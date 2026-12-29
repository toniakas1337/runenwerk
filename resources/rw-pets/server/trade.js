// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { RESOURCE, TREAT, refundPercent, care } = require("./config.js");
const { Locale, report, refuse, plays, announce } = require("./base.js");
const { inTurn } = require("./turns.js");
const Company = require("./company.js");
const Errands = require("./errands.js");
const Kinds = require("./kinds.js");
const Names = require("./names.js");
const Pets = require("./pets.js");
const Purse = require("./purse.js");

const Chronicle = Core.service("chronicle", ["add"]);
const Inventory = Core.service("inventory");

const OWNERSHIP = "ownership";
const PERCENT = 100;
const TREATS_MAX = 10;
const BOUGHT = { module: RESOURCE, reason: "bought at a pet shop" };

function refundFor({ price }) {
  return Math.floor((price * refundPercent) / PERCENT);
}

function readAnimal({ kind: id, look }) {
  const kind = Kinds.get(id) ?? refuse("shop.gone");
  if (!kind.looks.includes(look)) refuse("shop.gone");
  return { kind, look };
}

function writeChronicle(characterId, { name, kind }) {
  if (!Core.has("chronicle")) return;
  const values = { name, animal: Kinds.get(kind).phrase };
  Promise.resolve(Chronicle.add(characterId, { module: RESOURCE, kind: "pet", key: "chronicle.first", values, mark: "first" })).catch(report);
}

function tryOn(player, character, order) {
  const { kind, look } = readAnimal(order);
  if (!Pets.of(character.id)) Company.tryOn(player, { kind: kind.id, look });
}

function buy(player, character, order) {
  return inTurn(OWNERSHIP, async () => {
    const { kind, look } = readAnimal(order);
    const name = Names.read(order.name);
    if (order.price !== kind.price) refuse("shop.priceChanged");
    if (Pets.of(character.id)) refuse("shop.already");
    if (!(await Purse.take(player, kind.price))) refuse("shop.noMoney");
    const pet = await Pets.adopt(character.id, { kind: kind.id, look, name, price: kind.price }).catch(async (err) => {
      await Purse.give(player, character.id, kind.price, `return:${character.id}:${Date.now()}`);
      throw err;
    });
    Company.endTrial(player);
    if (plays(player, character.id)) Company.refresh(character.id);
    console.info(`[${RESOURCE}] Character ${character.id} bought pet ${pet.id}, ${pet.kind} "${pet.name}", for ${pet.price}`);
    writeChronicle(character.id, pet);
    announce("adopted", { characterId: character.id, petId: pet.id, kind: pet.kind, via: "shop" });
    return Locale.text("shop.bought", { name });
  });
}

function handBack(player, character) {
  return inTurn(OWNERSHIP, async () => {
    const pet = Pets.of(character.id) ?? refuse("noPet");
    if (Errands.isAway(character.id)) refuse("away", { name: pet.name });
    if (!(await Pets.release(pet))) refuse("noPet");
    Company.hide(character.id);
    await Purse.give(player, character.id, refundFor(pet), `refund:${pet.id}`);
    console.info(`[${RESOURCE}] Character ${character.id} handed pet ${pet.id}, ${pet.kind} "${pet.name}", back for ${refundFor(pet)}`);
    announce("left", { characterId: character.id, petId: pet.id, kind: pet.kind, via: "shop" });
    return Locale.text("shop.handedBack", { name: pet.name });
  });
}

async function buyTreats(player, character, { amount }) {
  if (!Number.isInteger(amount) || amount < 1 || amount > TREATS_MAX) refuse("shop.gone");
  const price = amount * care.treatPrice;
  if (!(await Purse.take(player, price))) refuse("shop.noMoney");
  let hasThem = false;
  try {
    hasThem = (await Inventory.give(player, TREAT, amount, BOUGHT)) === true;
  } catch (err) {
    report(err);
  }
  if (hasThem) return Locale.plural("shop.treats", amount);
  await Purse.give(player, character.id, price, `return:${character.id}:${Date.now()}`);
  return refuse("shop.noRoom");
}

module.exports = { OWNERSHIP, TREATS_MAX, refundFor, writeChronicle, tryOn, buy, handBack, buyTreats };
