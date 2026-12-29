// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { RESOURCE, keepDays } = require("./config.js");

const Db = Core.service("db");

const OPEN = "open";
const DONE = "done";
const UNDONE = "undone";
const BROKEN = "broken";

async function openDeal(firstId, secondId, pieces) {
  const deal = await Db.query("INSERT INTO rw_trade_deal (first_id, second_id, status, made_at) VALUES (?, ?, ?, NOW())", [firstId, secondId, OPEN]);
  const id = Number(deal.insertId);
  const lines = pieces.flatMap(({ from, to, item, amount }) => [id, from.characterId, to.characterId, item, amount]);
  await Db.query(`INSERT INTO rw_trade_line (deal_id, giver_id, taker_id, item, amount) VALUES ${pieces.map(() => "(?, ?, ?, ?, ?)").join(", ")}`, lines);
  return id;
}

function closeDeal(id, isDone) {
  return Db.query("UPDATE rw_trade_deal SET status = ? WHERE id = ?", [isDone ? DONE : UNDONE, id]);
}

async function openSale({ counterId, sellerId, buyerId, item, amount, price, fee, paidFrom }) {
  const sale = await Db.query(
    "INSERT INTO rw_trade_sale (counter_id, seller_id, buyer_id, item, amount, price, fee, paid_from, status, sold_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())",
    [counterId, sellerId, buyerId, item, amount, price, fee, paidFrom, OPEN],
  );
  return Number(sale.insertId);
}

function closeSale(id, isDone) {
  return Db.query("UPDATE rw_trade_sale SET status = ? WHERE id = ?", [isDone ? DONE : UNDONE, id]);
}

async function flagBroken() {
  const deals = await Db.query("SELECT id, first_id, second_id FROM rw_trade_deal WHERE status = ?", [OPEN]);
  for (const deal of deals) console.warn(`[${RESOURCE}] Trade ${deal.id} between ${deal.first_id} and ${deal.second_id} was cut off by a stop of the server, please check both`);
  await Db.query("UPDATE rw_trade_deal SET status = ? WHERE status = ?", [BROKEN, OPEN]);
  const sales = await Db.query("SELECT id, counter_id, buyer_id, item, amount, price FROM rw_trade_sale WHERE status = ?", [OPEN]);
  for (const sale of sales) {
    console.warn(`[${RESOURCE}] Sale ${sale.id} at counter ${sale.counter_id} was cut off by a stop of the server: ${sale.amount} x ${sale.item} for ${sale.price} to ${sale.buyer_id}`);
  }
  await Db.query("UPDATE rw_trade_sale SET status = ? WHERE status = ?", [BROKEN, OPEN]);
}

async function sweep() {
  await Db.query("DELETE FROM rw_trade_line WHERE deal_id IN (SELECT id FROM rw_trade_deal WHERE made_at < NOW() - INTERVAL ? DAY)", [keepDays]);
  await Db.query("DELETE FROM rw_trade_deal WHERE made_at < NOW() - INTERVAL ? DAY", [keepDays]);
  await Db.query("DELETE FROM rw_trade_sale WHERE sold_at < NOW() - INTERVAL ? DAY AND (status <> ? OR payout_id IN (SELECT id FROM rw_trade_payout WHERE status = 'paid'))", [keepDays, DONE]);
}

module.exports = { DONE, openDeal, closeDeal, openSale, closeSale, flagBroken, sweep };
