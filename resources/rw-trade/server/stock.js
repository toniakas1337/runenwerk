// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { RESOURCE, counters: settings } = require("./config.js");
const { Locale, report, refuse, plays, wholeAmount } = require("./base.js");
const { inTurn } = require("./turns.js");
const Counters = require("./counters.js");
const Due = require("./due.js");
const Items = require("./items.js");
const Till = require("./till.js");

const Db = Core.service("db");

function readRow(row) {
  return { id: Number(row.id), item: String(row.item), price: Number(row.price), amount: Number(row.amount), characterId: Number(row.character_id) };
}

async function list(counterId) {
  const rows = await Db.query("SELECT id, item, price, amount, character_id FROM rw_trade_goods WHERE counter_id = ? ORDER BY id", [counterId]);
  return rows.map(readRow);
}

async function find(counterId, id) {
  if (!Number.isInteger(id)) refuse("shop.gone");
  const [row] = await Db.query("SELECT id, item, price, amount, character_id FROM rw_trade_goods WHERE id = ? AND counter_id = ?", [id, counterId]);
  return row ? readRow(row) : refuse("shop.gone");
}

async function pull(counterId, { id, price }, amount) {
  const result = await Db.query("UPDATE rw_trade_goods SET amount = amount - ? WHERE id = ? AND counter_id = ? AND price = ? AND amount >= ?", [amount, id, counterId, price, amount]);
  return result.affectedRows === 1;
}

function pushBack({ id }, amount) {
  return Db.query("UPDATE rw_trade_goods SET amount = amount + ? WHERE id = ?", [amount, id]);
}

function readPrice(value) {
  return wholeAmount(value, 1, settings.maxPrice, "shop.badPrice", { max: settings.maxPrice });
}

function asKeeper(player, character, counterId, run) {
  return inTurn(counterId, async () => {
    const counter = Counters.demand(counterId);
    if (!(await Counters.isKeeper(player, character.id, counter))) refuse("shop.notKeeper");
    return run(counter);
  });
}

async function returnGoods(player, characterId, item, amount) {
  if (plays(player, characterId) && (await Items.give(player, item, amount))) return;
  await Due.keep(characterId, item, amount);
}

function put({ id }, characterId, { item, price, amount }) {
  return Db.query(
    `INSERT INTO rw_trade_goods (counter_id, character_id, item, price, amount) VALUES (?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE character_id = VALUES(character_id), price = VALUES(price), amount = amount + VALUES(amount)`,
    [id, characterId, item, price, amount],
  );
}

function stock(player, character, order, counterId) {
  return asKeeper(player, character, counterId, async (counter) => {
    const info = (typeof order.item === "string" && !Items.isBlocked(order.item) && Items.describe(order.item)) || refuse("hand.notForTrade");
    const price = readPrice(order.price);
    const amount = wholeAmount(order.amount, 1, await Items.count(player, info.item), "hand.notSoMany", { name: info.name });
    const goods = await list(counterId);
    const isNew = !goods.some(({ item }) => item === info.item);
    if (isNew && goods.length >= settings.maxKinds) refuse("shop.tooManyKinds", { max: settings.maxKinds });
    if (goods.reduce((sum, row) => sum + row.amount, 0) + amount > settings.maxPieces) refuse("shop.full", { max: settings.maxPieces });
    if (!plays(player, character.id) || !(await Items.take(player, info.item, amount))) refuse("hand.notSoMany", { name: info.name });
    try {
      await put(counter, character.id, { item: info.item, price, amount });
    } catch (err) {
      await returnGoods(player, character.id, info.item, amount);
      throw err;
    }
    await Counters.noteKeeper(counter, character.id).catch(report);
    console.info(`[${RESOURCE}] Counter ${counterId}: character ${character.id} put in ${amount} x ${info.item} at ${price}`);
    return Locale.text("shop.stocked", { amount, name: info.name });
  });
}

function setPrice(player, character, order, counterId) {
  return asKeeper(player, character, counterId, async () => {
    const row = await find(counterId, order.id);
    const price = readPrice(order.price);
    await Db.query("UPDATE rw_trade_goods SET price = ? WHERE id = ? AND counter_id = ?", [price, row.id, counterId]);
    return Locale.text("shop.priced", { name: Items.nameOf(row.item), coins: Locale.plural("coins", price) });
  });
}

function takeBack(player, character, order, counterId) {
  return asKeeper(player, character, counterId, async () => {
    const row = await find(counterId, order.id);
    const name = Items.nameOf(row.item);
    if (row.amount > 0) {
      const amount = wholeAmount(order.amount, 1, row.amount, "shop.fewer", { name });
      if ((await Items.room(player, row.item)) < amount) refuse("shop.noRoom");
      if (!(await pull(counterId, row, amount))) refuse("shop.gone");
      if (!plays(player, character.id) || !(await Items.give(player, row.item, amount))) {
        await pushBack(row, amount);
        refuse("shop.noRoom");
      }
      console.info(`[${RESOURCE}] Counter ${counterId}: character ${character.id} took back ${amount} x ${row.item} of ${row.characterId}`);
      if (amount < row.amount) return Locale.text("shop.takenBack", { amount, name });
    }
    await Db.query("DELETE FROM rw_trade_goods WHERE id = ? AND counter_id = ? AND amount = 0", [row.id, counterId]);
    return Locale.text("shop.cleared", { name });
  });
}

function emptyTill(player, character, order, counterId) {
  return asKeeper(player, character, counterId, async () => {
    const amount = await Till.empty(counterId, character.id);
    if (!amount) refuse("till.empty");
    console.info(`[${RESOURCE}] Counter ${counterId}: character ${character.id} emptied the till, ${amount}`);
    return Locale.plural("till.taken", amount);
  });
}

async function kinds() {
  const rows = await Db.query("SELECT DISTINCT item FROM rw_trade_goods ORDER BY item");
  return rows.map(({ item }) => ({ id: String(item), name: Items.nameOf(String(item)) }));
}

module.exports = { list, kinds, find, pull, pushBack, stock, setPrice, takeBack, emptyTill };
