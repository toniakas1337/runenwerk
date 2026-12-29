// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { HOUR_MS, MINUTE_MS, keepMs } = require("./config.js");
const { safe } = require("./base.js");
const Echoes = require("./echoes.js");
const Lying = require("./lying.js");
const Texts = require("./texts.js");

const Db = Core.service("db");

const LIVE = Texts.LIVE.map((state) => `'${state}'`).join(", ");
const BATCH = 200;

function withdraw(textId) {
  Lying.clear(textId);
  Echoes.stop(textId);
}

function restore(text) {
  if (!text || text.endsAt <= Date.now()) return;
  if (text.state === "lying") Lying.show(text);
  if (text.state === "talked") Echoes.keep(text);
}

async function closeBoard(boardId) {
  await Db.query("UPDATE rw_rumors_text SET state = 'gone', ends_at = LEAST(ends_at, ?) WHERE board_id = ? AND state = 'pinned'", [Date.now(), boardId]);
}

async function expire() {
  Echoes.sweep();
  const now = Date.now();
  const ended = await Texts.select(`state IN (${LIVE}) AND ends_at <= ?`, [now]);
  for (const text of ended) {
    withdraw(text.id);
    await Texts.change(text, { state: "gone" });
  }
  await Db.query("DELETE FROM rw_rumors_echo WHERE ends_at <= ?", [now]);
}

async function purge() {
  const before = Date.now() - keepMs;
  const old = await Db.query(`SELECT id FROM rw_rumors_text WHERE state NOT IN (${LIVE}) AND ends_at < ? AND moved_at < ? ORDER BY id LIMIT ${BATCH}`, [before, before]);
  for (const { id } of old) {
    for (const table of ["heard", "report", "log"]) await Db.query(`DELETE FROM rw_rumors_${table} WHERE text_id = ?`, [id]);
    await Db.query("DELETE FROM rw_rumors_text WHERE id = ?", [id]);
  }
  await Db.query("DELETE FROM rw_rumors_log WHERE text_id IS NULL AND happened_at < ?", [before]);
  await Db.query("DELETE FROM rw_rumors_suspension WHERE until_at < ?", [Date.now()]);
  await Db.query("DELETE FROM rw_rumors_message WHERE made_at < ?", [before]);
}

async function setUp() {
  await expire();
  await purge();
  setInterval(safe(expire), MINUTE_MS);
  setInterval(safe(purge), HOUR_MS);
}

module.exports = { setUp, withdraw, restore, closeBoard };
