// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { RESOURCE, trade } = require("./config.js");
const { Locale, report, safe, refuse, plays, inform, locate, distance } = require("./base.js");
const Goods = require("./goods.js");
const Sales = require("./sales.js");

const Characters = Core.service("characters");
const Money = Core.service("money");
const Notify = Core.service("notify");

const NEAR_MAX = 5;
const LAPSED = "lapsed";

const pending = new Set();

function isNear(player, other) {
  return distance(locate(player), locate(other)) <= trade.distanceCm;
}

function near(player, characterId) {
  return Characters.sessions()
    .filter((session) => session.character && session.character.id !== characterId && isNear(player, session.player))
    .slice(0, NEAR_MAX)
    .map(({ character }) => ({ id: character.id, name: character.name }));
}

function maySell(player) {
  return !trade.onlyAlchemists || Goods.isAlchemist(player);
}

function wholeAmount(value, max) {
  if (!Number.isInteger(value) || value < 1 || value > max) refuse("trade.badAmount");
  return value;
}

function wholePrice(value, amount) {
  if (!Number.isInteger(value) || value < 1) refuse("trade.badPrice");
  if (value > trade.maxPrice * amount) refuse("trade.tooDear", { max: trade.maxPrice });
  return value;
}

function read(player, character, order) {
  if (!maySell(player)) refuse("trade.onlyAlchemists");
  const recipe = Goods.recipe(order.recipe);
  const amount = wholeAmount(order.amount, Goods.count(player, recipe.item));
  const price = wholePrice(order.price, amount);
  const target = Number.isInteger(order.to) ? Characters.playerOf(order.to) : null;
  if (!target || order.to === character.id || !plays(target, order.to) || !isNear(player, target)) refuse("trade.notNear");
  return { recipe, amount, price, target, targetId: order.to };
}

function askBuyer(seller, { recipe, amount, price, target }) {
  const coins = Locale.plural("coins", price);
  const question = Notify.ask(target, {
    title: Locale.text("trade.askTitle"),
    text: Locale.text("trade.ask", { seller: seller.name, amount, name: recipe.name, coins }),
    yes: Locale.text("trade.yes"),
    no: Locale.text("trade.no"),
  });
  const deadline = new Promise((resolve) => setTimeout(() => resolve(LAPSED), trade.answerMs));
  return Promise.race([question, deadline]);
}

async function takeMoney(player, price) {
  try {
    await Money.take(player, price);
    return true;
  } catch (err) {
    if (err.code !== "money:insufficient-cash" && (await Money.cash(player)) >= price) report(err);
    return false;
  }
}

async function payOut(player, price, memo) {
  try {
    await Money.give(player, price);
  } catch (err) {
    report(err);
    const account = await Money.account(player);
    await Money.credit(account.id, price, { module: RESOURCE, memo });
  }
}

async function handOver(player, deal) {
  const { recipe, amount, price, target } = deal;
  if (!(await Goods.take(player, recipe.item, amount))) refuse("trade.stockGone");
  if (!(await takeMoney(target, price))) {
    await Goods.give(player, recipe.item, amount);
    inform(target, Locale.text("trade.noMoney"), "error");
    refuse("trade.buyerNoMoney");
  }
  if (!(await Goods.give(target, recipe.item, amount))) {
    await Money.give(target, price);
    await Goods.give(player, recipe.item, amount);
    refuse("trade.failed");
  }
  await payOut(player, price, Locale.text("shelf.memo", { amount, name: recipe.name }));
}

async function close(player, character, deal) {
  const answer = await askBuyer(character, deal);
  const { recipe, amount, price, target, targetId } = deal;
  if (answer !== true) refuse(answer === false ? "trade.declined" : "trade.noAnswer");
  if (!plays(player, character.id) || !plays(target, targetId) || !isNear(player, target)) refuse("trade.notNear");
  if (!Goods.hasRoom(target, recipe, amount)) refuse("trade.noRoom");
  if ((await Money.cash(target)) < price) {
    inform(target, Locale.text("trade.noMoney"), "error");
    refuse("trade.buyerNoMoney");
  }
  await handOver(player, deal);
  const coins = Locale.plural("coins", price);
  inform(target, Locale.text("trade.bought", { amount, name: recipe.name, coins }), "success");
  await Sales.log({ sellerId: character.id, buyerId: targetId, item: recipe.item, amount, price, via: "hand" });
  return Locale.text("trade.sold", { amount, name: recipe.name, coins });
}

function offer(player, character, order, done) {
  const deal = read(player, character, order);
  if (pending.has(character.id)) refuse("trade.pending");
  if (pending.has(deal.targetId)) refuse("trade.buyerBusy");
  pending.add(character.id);
  pending.add(deal.targetId);
  safe(() =>
    close(player, character, deal)
      .then((text) => done(null, text), (err) => done(err))
      .finally(() => {
        pending.delete(character.id);
        pending.delete(deal.targetId);
      }),
  )();
  return Locale.text("trade.offered");
}

module.exports = { near, maySell, wholeAmount, wholePrice, takeMoney, offer };
