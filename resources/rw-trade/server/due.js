// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { RESOURCE } = require("./config.js");
const { Locale, report, plays, inform } = require("./base.js");
const Items = require("./items.js");
const Purse = require("./purse.js");

const Characters = Core.service("characters");
const Db = Core.service("db");

const PORTION = 10;

const delivering = new Set();

async function keep(characterId, item, amount) {
  try {
    await Db.query("INSERT INTO rw_trade_goods (counter_id, character_id, item, amount) VALUES (NULL, ?, ?, ?)", [characterId, item, amount]);
  } catch (err) {
    console.error(`[${RESOURCE}] Lost for character ${characterId}: ${amount} x ${item} could not be handed back and could not be stored`);
    report(err);
  }
}

function forget(id) {
  return Db.query("DELETE FROM rw_trade_goods WHERE id = ? AND counter_id IS NULL AND amount = 0", [id]);
}

async function payCoins({ id, characterId, amount }) {
  await Purse.credit(characterId, amount, { what: "due", id, memo: Locale.text("due.memo") });
  await Db.query("UPDATE rw_trade_goods SET amount = 0 WHERE id = ? AND counter_id IS NULL", [id]);
  await forget(id);
  return amount;
}

async function handPortion(player, { id, characterId, item }, amount) {
  const claim = await Db.query("UPDATE rw_trade_goods SET amount = amount - ? WHERE id = ? AND counter_id IS NULL AND amount >= ?", [amount, id, amount]);
  if (claim.affectedRows !== 1) return false;
  if (plays(player, characterId) && (await Items.give(player, item, amount))) return true;
  await Db.query("UPDATE rw_trade_goods SET amount = amount + ? WHERE id = ?", [amount, id]);
  return false;
}

async function handOver(player, row) {
  const info = Items.describe(row.item);
  if (!info) return 0;
  let left = row.amount;
  while (left > 0 && plays(player, row.characterId)) {
    const portion = Math.min(left, info.limit === null ? PORTION : await Items.room(player, row.item));
    if (portion < 1 || !(await handPortion(player, row, portion))) break;
    left -= portion;
  }
  if (left === 0) await forget(row.id);
  return row.amount - left;
}

async function readRows(characterId) {
  const rows = await Db.query("SELECT id, item, amount FROM rw_trade_goods WHERE character_id = ? AND counter_id IS NULL AND amount > 0 ORDER BY id LIMIT 100", [characterId]);
  return rows.map((row) => ({ id: Number(row.id), characterId, item: String(row.item), amount: Number(row.amount) }));
}

function tell(player, handed, left) {
  if (handed.length) inform(player, Locale.text("due.handed", { goods: handed.join(", ") }), "success");
  if (left) inform(player, Locale.text("due.waiting"), "warning");
}

async function deliverRow(player, row) {
  const isCoins = row.item === Purse.COINS;
  const amount = isCoins ? await payCoins(row) : await handOver(player, row);
  const text = isCoins ? Locale.plural("coins", amount) : Locale.text("piece", { amount, name: Items.nameOf(row.item) });
  return { text: amount ? text : "", isDone: amount === row.amount };
}

async function deliver(characterId) {
  const player = Characters.playerOf(characterId);
  if (!player || delivering.has(characterId)) return;
  delivering.add(characterId);
  try {
    const results = [];
    for (const row of await readRows(characterId)) {
      results.push(await deliverRow(player, row).catch((err) => {
        report(err);
        return { text: "", isDone: false };
      }));
    }
    tell(player, results.map(({ text }) => text).filter(Boolean), results.some(({ isDone }) => !isDone));
  } finally {
    delivering.delete(characterId);
  }
}

module.exports = { keep, deliver };
