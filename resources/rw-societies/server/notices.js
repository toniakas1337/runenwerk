// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { notices } = require("./config.js");
const { Locale, DAY_MS, refuse, refuseCount } = require("./base.js");
const Log = require("./log.js");
const Ranks = require("./ranks.js");
const Store = require("./store.js");
const Words = require("./words.js");

const Db = Core.service("db");

const SHORTEST = 3;
const SECOND_MS = 1000;

const pauses = new Map();

async function list(societyId) {
  const rows = await Db.query(`SELECT id, character_id, text, posted_at FROM rw_societies_notice WHERE society_id = ? AND posted_at > ? ORDER BY id DESC LIMIT ${notices.max}`, [societyId, Date.now() - notices.keepDays * DAY_MS]);
  await Store.learnNames(rows.map((row) => Number(row.character_id)));
  return rows.map((row) => ({ id: Number(row.id), characterId: Number(row.character_id), text: String(row.text), postedAt: Number(row.posted_at) }));
}

async function post(character, { society, member }, order) {
  Ranks.demand(member, "notice");
  const text = Words.read(order.text, "notice", [SHORTEST, notices.length]);
  const waitMs = (pauses.get(character.id) ?? 0) - Date.now();
  if (waitMs > 0) refuseCount("notices.tooSoon", Math.ceil(waitMs / SECOND_MS));
  pauses.set(character.id, Date.now() + notices.pauseMs);
  await Db.query("INSERT INTO rw_societies_notice (society_id, character_id, text, posted_at) VALUES (?, ?, ?, ?)", [society.id, character.id, text, Date.now()]);
  return Locale.text("notices.posted");
}

async function find(societyId, id) {
  const [row] = Number.isInteger(id) ? await Db.query("SELECT id, character_id, text FROM rw_societies_notice WHERE id = ? AND society_id = ?", [id, societyId]) : [];
  return row ?? refuse("notices.gone");
}

function drop(id) {
  return Db.query("DELETE FROM rw_societies_notice WHERE id = ?", [id]);
}

async function remove(character, { society, member }, order) {
  const notice = await find(society.id, order.id);
  const authorId = Number(notice.character_id);
  if (authorId !== character.id && member.rank < Ranks.ELDER) refuse("ranks.notAllowed");
  await drop(notice.id);
  await Log.add({ societyId: society.id, kind: "notice", actorId: character.id, targetId: authorId, detail: String(notice.text) });
  return Locale.text("notices.removed");
}

function sweep() {
  return Db.query("DELETE FROM rw_societies_notice WHERE posted_at < ?", [Date.now() - notices.keepDays * DAY_MS]);
}

module.exports = { list, post, find, drop, remove, sweep };
