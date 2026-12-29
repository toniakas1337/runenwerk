// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { Locale, report } = require("./base.js");
const { DONE } = require("./ledger.js");
const Purse = require("./purse.js");

const Db = Core.service("db");

const OPEN = "open";
const PAID = "paid";

async function sum(where, values) {
  const [row] = await Db.query(`SELECT COALESCE(SUM(price - fee), 0) AS total FROM rw_trade_sale WHERE ${where}`, values);
  return Number(row.total);
}

function amount(counterId) {
  return sum("counter_id = ? AND payout_id = 0 AND status = ?", [counterId, DONE]);
}

async function settle({ id, characterId }) {
  const total = await sum("payout_id = ?", [id]);
  if (total > 0) await Purse.credit(characterId, total, { what: "till", id, memo: Locale.text("till.memo") });
  await Db.query("UPDATE rw_trade_payout SET amount = ?, status = ? WHERE id = ?", [total, PAID, id]);
  return total;
}

async function empty(counterId, characterId) {
  if ((await amount(counterId)) < 1) return 0;
  const payout = await Db.query("INSERT INTO rw_trade_payout (counter_id, character_id, status, taken_at) VALUES (?, ?, ?, NOW())", [counterId, characterId, OPEN]);
  const id = Number(payout.insertId);
  await Db.query("UPDATE rw_trade_sale SET payout_id = ? WHERE counter_id = ? AND payout_id = 0 AND status = ?", [id, counterId, DONE]);
  return settle({ id, characterId });
}

async function resume() {
  const rows = await Db.query("SELECT id, character_id FROM rw_trade_payout WHERE status = ? AND taken_at < NOW() - INTERVAL 1 MINUTE", [OPEN]);
  for (const row of rows) await settle({ id: Number(row.id), characterId: Number(row.character_id) }).catch(report);
}

module.exports = { amount, empty, resume };
