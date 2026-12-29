// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { RESOURCE, recipeOfItem } = require("./config.js");
const { Locale, report, announce } = require("./base.js");

const Db = Core.service("db");
const Money = Core.service("money");

async function record({ sellerId, buyerId, item, amount, price, via, isPaid }) {
  const result = await Db.query(
    "INSERT INTO rw_alchemy_sale (seller_id, buyer_id, item, amount, price, via, paid, sold_at) VALUES (?, ?, ?, ?, ?, ?, ?, NOW())",
    [sellerId, buyerId, item, amount, price, via, isPaid ? 1 : 0],
  );
  return Number(result.insertId);
}

function tell({ sellerId, buyerId, item, amount, price, via }) {
  announce("sold", { sellerId, buyerId, item, amount, price, via });
}

async function log(sale) {
  tell(sale);
  await record({ ...sale, isPaid: true }).catch(report);
}

async function pay({ id, sellerId, item, amount, price }) {
  const reference = `${RESOURCE}:sale:${id}`;
  const known = await Money.transaction(reference);
  if (known?.status !== "completed") {
    const account = await Money.account(sellerId);
    const name = recipeOfItem(item)?.name ?? item;
    await Money.credit(account.id, price, { module: RESOURCE, memo: Locale.text("shelf.memo", { amount, name }), reference });
  }
  await Db.query("UPDATE rw_alchemy_sale SET paid = 1 WHERE id = ?", [id]);
}

async function payOpen() {
  const rows = await Db.query("SELECT id, seller_id, item, amount, price FROM rw_alchemy_sale WHERE paid = 0 ORDER BY id LIMIT 200");
  for (const row of rows) {
    const sale = { id: Number(row.id), sellerId: Number(row.seller_id), item: String(row.item), amount: Number(row.amount), price: Number(row.price) };
    await pay(sale).catch(report);
  }
}

module.exports = { record, tell, log, pay, payOpen };
