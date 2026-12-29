// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { trade, recipes } = require("./config.js");
const { Locale, report, refuse, inform } = require("./base.js");
const Day = require("./day.js");
const Goods = require("./goods.js");
const Sales = require("./sales.js");
const Trade = require("./trade.js");

const Db = Core.service("db");
const Characters = Core.service("characters");
const Money = Core.service("money");

const SHOP = 0;
const AMOUNT_MAX = 99;

async function find(place, id) {
  if (!Number.isInteger(id)) refuse("shelf.gone");
  const [row] = await Db.query("SELECT id, owner_id, recipe, price, amount FROM rw_alchemy_shelf WHERE id = ? AND place = ? AND amount > 0", [id, place]);
  if (!row) refuse("shelf.gone");
  return { id: Number(row.id), ownerId: Number(row.owner_id), recipe: Goods.recipe(String(row.recipe)), price: Number(row.price), amount: Number(row.amount) };
}

async function list(place, characterId) {
  const rows = await Db.query("SELECT id, owner_id, recipe, price, amount FROM rw_alchemy_shelf WHERE place = ? AND amount > 0 ORDER BY recipe, price", [place]);
  const owners = [...new Set(rows.map((row) => Number(row.owner_id)).filter((id) => id !== SHOP))];
  const names = new Map((await Characters.names(owners)).map(({ id, name }) => [id, name]));
  return rows
    .filter((row) => recipes.has(String(row.recipe)))
    .map((row) => {
      const ownerId = Number(row.owner_id);
      return {
        id: Number(row.id),
        item: recipes.get(String(row.recipe)).item,
        name: recipes.get(String(row.recipe)).name,
        color: recipes.get(String(row.recipe)).color,
        seller: ownerId === SHOP ? Locale.text("shelf.shop") : names.get(ownerId) ?? Locale.text("shelf.someone"),
        price: Number(row.price),
        amount: Number(row.amount),
        isMine: ownerId === characterId,
      };
    });
}

function put(place, ownerId, recipeId, price, amount) {
  return Db.query(
    `INSERT INTO rw_alchemy_shelf (place, owner_id, recipe, price, amount) VALUES (?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE price = VALUES(price), amount = amount + VALUES(amount)`,
    [place, ownerId, recipeId, price, amount],
  );
}

async function pull({ id, price }, amount) {
  const result = await Db.query("UPDATE rw_alchemy_shelf SET amount = amount - ? WHERE id = ? AND price = ? AND amount >= ?", [amount, id, price, amount]);
  if (result.affectedRows !== 1) refuse("shelf.gone");
}

function pushBack({ id }, amount) {
  return Db.query("UPDATE rw_alchemy_shelf SET amount = amount + ? WHERE id = ?", [amount, id]).catch(report);
}

async function stock(player, character, place, order) {
  if (!Trade.maySell(player)) refuse("trade.onlyAlchemists");
  const recipe = Goods.recipe(order.recipe);
  const amount = Trade.wholeAmount(order.amount, Goods.count(player, recipe.item));
  const price = Trade.wholePrice(order.price, 1);
  const [row] = await Db.query("SELECT COALESCE(SUM(amount), 0) AS total FROM rw_alchemy_shelf WHERE owner_id = ?", [character.id]);
  if (Number(row.total) + amount > trade.shelfMax) refuse("shelf.full", { max: trade.shelfMax });
  if (!(await Goods.take(player, recipe.item, amount))) refuse("trade.stockGone");
  try {
    await put(place, character.id, recipe.id, price, amount);
  } catch (err) {
    await Goods.give(player, recipe.item, amount);
    throw err;
  }
  return Locale.text("shelf.stocked", { amount, name: recipe.name });
}

async function takeBack(player, character, place, order) {
  const row = await find(place, order.id);
  if (row.ownerId !== character.id) refuse("shelf.gone");
  const amount = Trade.wholeAmount(order.amount, row.amount);
  if (!Goods.hasRoom(player, row.recipe, amount)) refuse("brew.noRoom", { name: row.recipe.name });
  await pull(row, amount);
  if (!(await Goods.give(player, row.recipe.item, amount))) {
    await pushBack(row, amount);
    refuse("trade.failed");
  }
  return Locale.text("shelf.takenBack", { amount, name: row.recipe.name });
}

async function payOwner(row, buyerId, amount, price) {
  const sale = { sellerId: row.ownerId, buyerId, item: row.recipe.item, amount, price, via: "shelf" };
  Sales.tell(sale);
  if (row.ownerId === SHOP) {
    await Sales.record({ ...sale, isPaid: true });
    return;
  }
  const id = await Sales.record({ ...sale, isPaid: false });
  await Sales.pay({ ...sale, id });
  const coins = Locale.plural("coins", price);
  inform(Characters.playerOf(row.ownerId), Locale.text("shelf.income", { amount, name: row.recipe.name, coins }), "success");
}

async function buy(player, character, place, order) {
  const row = await find(place, order.id);
  if (row.ownerId === character.id) refuse("shelf.own");
  if (order.price !== row.price) refuse("shelf.priceChanged");
  const amount = Trade.wholeAmount(order.amount, Math.min(row.amount, AMOUNT_MAX));
  const price = row.price * amount;
  if ((await Money.cash(player)) < price) refuse("trade.noMoney");
  if (!Goods.hasRoom(player, row.recipe, amount)) refuse("brew.noRoom", { name: row.recipe.name });
  await pull(row, amount);
  if (!(await Trade.takeMoney(player, price))) {
    await pushBack(row, amount);
    refuse("trade.noMoney");
  }
  if (!(await Goods.give(player, row.recipe.item, amount))) {
    await Money.give(player, price);
    await pushBack(row, amount);
    refuse("trade.failed");
  }
  await payOwner(row, character.id, amount, price).catch(report);
  return Locale.text("shelf.bought", { amount, name: row.recipe.name, coins: Locale.plural("coins", price) });
}

async function sell(player, character, place, order) {
  const recipe = Goods.recipe(order.recipe);
  if (recipe.fallback < 1) refuse("shelf.notWanted");
  const amount = Trade.wholeAmount(order.amount, Goods.count(player, recipe.item));
  if (!(await Day.reserve(character.id, "sold", amount, trade.shopPerDay))) refuse("shelf.enough", { max: trade.shopPerDay });
  const isTaken = await Goods.take(player, recipe.item, amount).catch((err) => {
    report(err);
    return false;
  });
  if (!isTaken) {
    await Day.release(character.id, "sold", amount);
    refuse("trade.stockGone");
  }
  const price = recipe.fallback * amount;
  try {
    await Money.give(player, price);
  } catch (err) {
    await Goods.give(player, recipe.item, amount);
    await Day.release(character.id, "sold", amount);
    throw err;
  }
  await put(place, SHOP, recipe.id, recipe.price, amount).catch(report);
  await Sales.log({ sellerId: character.id, buyerId: SHOP, item: recipe.item, amount, price, via: "shop" });
  return Locale.text("shelf.sold", { amount, name: recipe.name, coins: Locale.plural("coins", price) });
}

async function total(item) {
  const ids = [...recipes.values()].filter((recipe) => recipe.item === item).map((recipe) => recipe.id);
  if (!ids.length) return 0;
  const [row] = await Db.query(`SELECT COALESCE(SUM(amount), 0) AS total FROM rw_alchemy_shelf WHERE recipe IN (${ids.map(() => "?").join(", ")})`, ids);
  return Number(row.total);
}

module.exports = { list, stock, takeBack, buy, sell, total };
