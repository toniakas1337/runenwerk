// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { counters: settings } = require("./config.js");
const { Locale, report, refuse, plays, inform, announce, wholeAmount } = require("./base.js");
const { inTurn } = require("./turns.js");
const Counters = require("./counters.js");
const Due = require("./due.js");
const Items = require("./items.js");
const Ledger = require("./ledger.js");
const Purse = require("./purse.js");
const Stock = require("./stock.js");

const Characters = Core.service("characters");

const POUCH = "pouch";
const ACCOUNT = "account";

async function chooseSource(player, total) {
  if ((await Purse.cash(player)) >= total) return POUCH;
  if (settings.takesAccount && (await Purse.balance(player)) >= total) return ACCOUNT;
  return refuse(settings.takesAccount ? "shop.noMoney" : "shop.noCash");
}

function pay(player, sale) {
  if (sale.paidFrom === POUCH) return Purse.take(player, sale.price);
  return Purse.debit(player, sale.price, { what: "sale", id: sale.id, memo: sale.memo });
}

async function refund(player, sale) {
  if (sale.paidFrom === POUCH && plays(player, sale.buyerId) && (await Purse.give(player, sale.price))) return;
  try {
    await Purse.credit(sale.buyerId, sale.price, { what: "refund", id: sale.id, memo: Locale.text("shop.refund") });
  } catch (err) {
    report(err);
    await Due.keep(sale.buyerId, Purse.COINS, sale.price);
  }
}

async function complete(player, sale, row) {
  if (!(await Stock.pull(sale.counterId, row, sale.amount))) refuse("shop.gone");
  if (!plays(player, sale.buyerId) || !(await pay(player, sale))) {
    await Stock.pushBack(row, sale.amount);
    refuse("shop.noMoney");
  }
  if (!plays(player, sale.buyerId) || !(await Items.give(player, sale.item, sale.amount))) {
    await refund(player, sale);
    await Stock.pushBack(row, sale.amount);
    refuse("shop.noRoom");
  }
}

function tellOwner(counter, { amount, price }, name) {
  if (counter.characterId === null) return;
  const text = Locale.text("shop.income", { title: counter.title, amount, name, coins: Locale.plural("coins", price) });
  inform(Characters.playerOf(counter.characterId), text, "success");
}

function buy(player, character, order, counterId) {
  return inTurn(counterId, async () => {
    const counter = Counters.demand(counterId);
    if (await Counters.isKeeper(player, character.id, counter)) refuse("shop.own");
    const row = await Stock.find(counterId, order.id);
    const name = Items.nameOf(row.item);
    if (order.price !== row.price) refuse("shop.priceChanged", { name });
    if (row.amount < 1) refuse("shop.soldOut", { name });
    const amount = wholeAmount(order.amount, 1, row.amount, "shop.fewer", { name });
    const price = row.price * amount;
    const paidFrom = await chooseSource(player, price);
    if ((await Items.room(player, row.item)) < amount) refuse("shop.noRoom");
    const draft = {
      counterId,
      sellerId: row.characterId,
      buyerId: character.id,
      item: row.item,
      amount,
      price,
      fee: Math.floor((price * settings.feePercent) / 100),
      paidFrom,
    };
    const sale = { ...draft, id: await Ledger.openSale(draft), memo: Locale.text("shop.memo", { title: counter.title }) };
    try {
      await complete(player, sale, row);
    } catch (err) {
      await Ledger.closeSale(sale.id, false).catch(report);
      throw err;
    }
    await Ledger.closeSale(sale.id, true).catch(report);
    announce("sold", { saleId: sale.id, ...draft });
    tellOwner(counter, sale, name);
    return Locale.text(paidFrom === POUCH ? "shop.bought" : "shop.boughtByAccount", { amount, name, coins: Locale.plural("coins", price) });
  });
}

module.exports = { buy };
