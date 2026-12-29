// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { RESOURCE } = require("./config.js");
const { Locale, refuse, logError } = require("./base.js");
const Goods = require("./goods.js");
const Spots = require("./spots.js");

const Characters = Core.service("characters");
const Money = Core.service("money", ["cash", "give", "take", "account", "credit"]);

const TOO_LITTLE = ["money:insufficient", "money:insufficient-cash", "INSUFFICIENT_COUNT"];

async function pay(player, price) {
  if (!price) return;
  try {
    if ((await Money.cash(player)) < price) refuse("shop.noCash");
    await Money.take(player, price);
  } catch (err) {
    if (!TOO_LITTLE.includes(err?.code)) throw err;
    refuse("shop.noCash");
  }
}

async function putInPouch(player, price) {
  try {
    await Money.give(player, price);
    return true;
  } catch (err) {
    logError(err);
    return false;
  }
}

async function payBack(player, character, price) {
  if (!price || (Characters.isActive(player, character.id) && (await putInPouch(player, price)))) return;
  const account = await Money.account(character.id);
  await Money.credit(account.id, price, { module: RESOURCE, memo: Locale.text("shop.memo"), reference: `${RESOURCE}:return:${character.id}:${Date.now()}` });
}

async function buy(player, character, { id }) {
  const good = Goods.get(String(id ?? "")) ?? refuse("failed");
  if (!Spots.isAt(player, Spots.SHOP)) refuse("shop.left");
  const price = Goods.priceOf(good);
  await pay(player, price);
  const hasGot = Characters.isActive(player, character.id) && (await Goods.give(player, good).catch((err) => logError(err)));
  if (hasGot) {
    console.info(`[${RESOURCE}] Character ${character.id} bought ${good.id} for ${price}`);
    return Locale.text("shop.bought", { prank: good.name });
  }
  await payBack(player, character, price);
  return refuse("shop.noRoom");
}

async function cash(player) {
  return Core.has("money") ? Money.cash(player) : null;
}

module.exports = { buy, cash };
