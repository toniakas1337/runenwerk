// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { RESOURCE, keepDays } = require("./config.js");
const { Locale, report, refuse } = require("./base.js");
const Purse = require("./purse.js");

const Db = Core.service("db");

const OPEN = "open";
const PAID = "paid";
const DONE = "done";
const UNDONE = "undone";
const BROKEN = "broken";

function mark(id, status) {
  return Db.query("UPDATE rw_travel_journey SET status = ? WHERE id = ?", [status, id]);
}

async function refund(player, journey) {
  await Purse.refund(player, journey, Locale.text("journey.refund"));
  await mark(journey.id, UNDONE);
}

async function charge(player, character, { kind, from, to, price }) {
  const paidFrom = await Purse.chooseSource(player, price);
  const row = await Db.query(
    "INSERT INTO rw_travel_journey (character_id, kind, from_id, to_id, from_title, to_title, price, paid_from, status, started_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())",
    [character.id, kind, from.id, to.id, from.title, to.title, price, paidFrom, OPEN],
  );
  const memo = Locale.text(`journey.memo.${kind}`, { place: to.title });
  const journey = { id: Number(row.insertId), characterId: character.id, price, paidFrom, memo };
  if (!(await Purse.pay(player, journey))) {
    await mark(journey.id, UNDONE);
    refuse("journey.noMoney");
  }
  try {
    await mark(journey.id, PAID);
  } catch (err) {
    await Purse.refund(player, journey, Locale.text("journey.refund"));
    throw err;
  }
  return journey;
}

function finish(id) {
  return mark(id, DONE);
}

async function resume() {
  const open = await Db.query("SELECT id, character_id, price FROM rw_travel_journey WHERE status = ?", [OPEN]);
  for (const row of open) console.warn(`[${RESOURCE}] Journey ${row.id} of character ${row.character_id} was cut off while ${row.price} galleons were being paid, please check`);
  await Db.query("UPDATE rw_travel_journey SET status = ? WHERE status = ?", [BROKEN, OPEN]);
  const paid = await Db.query("SELECT id, character_id, price, paid_from FROM rw_travel_journey WHERE status = ?", [PAID]);
  for (const row of paid) {
    const journey = { id: Number(row.id), characterId: Number(row.character_id), price: Number(row.price), paidFrom: String(row.paid_from) };
    await refund(null, journey).catch(report);
  }
}

function sweep() {
  return Db.query("DELETE FROM rw_travel_journey WHERE started_at < NOW() - INTERVAL ? DAY AND status <> ?", [keepDays, PAID]);
}

module.exports = { charge, refund, finish, resume, sweep };
