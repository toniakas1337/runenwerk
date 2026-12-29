// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { RESOURCE, FULL, TREAT, care } = require("./config.js");
const { Locale, report, refuse, inform, announce } = require("./base.js");
const Pets = require("./pets.js");

const Characters = Core.service("characters");
const Inventory = Core.service("inventory");

const ALMOST_FULL = 95;
const FED = { module: RESOURCE, reason: "fed to a pet" };

let removeTreat = null;

function isHungry({ satiety }) {
  return satiety < care.hungryBelow;
}

function isStarving({ satiety }) {
  return satiety <= 0;
}

function moodOf(pet) {
  if (isStarving(pet)) return "starving";
  return isHungry(pet) ? "hungry" : "content";
}

function spend(characterId, amount) {
  const before = Pets.of(characterId);
  if (!before || !(amount > 0)) return;
  const pet = Pets.change(characterId, { satiety: Math.max(0, before.satiety - amount) });
  const mood = moodOf(pet);
  if (mood === moodOf(before)) return;
  inform(Characters.playerOf(characterId), Locale.text(`care.${mood}`, { name: pet.name }), "warning");
  announce("hungry", { characterId, petId: pet.id, kind: pet.kind, mood });
}

function drain(characterId, ms) {
  spend(characterId, (ms / care.fullMs) * FULL);
}

function demandHungry(characterId) {
  const pet = Pets.of(characterId) ?? refuse("noPet");
  if (pet.satiety > ALMOST_FULL) refuse("care.full", { name: pet.name });
  return pet;
}

function nourish(characterId, item) {
  const { value } = care.food.find((food) => food.item === item);
  const pet = Pets.of(characterId);
  if (!pet) return null;
  const next = Pets.change(characterId, { satiety: Math.min(FULL, pet.satiety + value) });
  announce("fed", { characterId, petId: next.id, kind: next.kind, item });
  return next;
}

async function feed(player, character, item) {
  if (!care.food.some((food) => food.item === item)) refuse("care.missing");
  demandHungry(character.id);
  if (!(await count(player, item))) refuse("care.missing");
  if ((await Inventory.take(player, item, 1, FED)) !== true) refuse("care.missing");
  const pet = nourish(character.id, item);
  return pet ? Locale.text("care.fed", { name: pet.name }) : "";
}

function useTreat(player) {
  const character = Characters.active(player);
  const pet = character ? Pets.of(character.id) : null;
  if (!pet || pet.satiety > ALMOST_FULL) {
    inform(player, pet ? Locale.text("care.full", { name: pet.name }) : Locale.text("noPet"), "warning");
    throw new Error("The treat was not used, there is no pet to feed right now");
  }
  nourish(character.id, TREAT);
  inform(player, Locale.text("care.fed", { name: pet.name }), "success");
}

async function count(player, item) {
  try {
    return Number(await Inventory.count(player, item)) || 0;
  } catch (err) {
    report(err);
    return 0;
  }
}

function nameOf(item) {
  if (item === TREAT) return Locale.text("treat.name");
  try {
    return Inventory.describe(item)?.name ?? item;
  } catch (err) {
    report(err);
    return item;
  }
}

async function carried(player) {
  const counts = await Promise.all(care.food.map(({ item }) => count(player, item)));
  return care.food.map(({ item, value }, index) => ({ item, name: nameOf(item), value, amount: counts[index] })).filter(({ amount }) => amount > 0);
}

function setUp() {
  removeTreat = Inventory.register({
    id: TREAT,
    module: RESOURCE,
    name: Locale.text("treat.name"),
    text: Locale.text("treat.text"),
    category: Locale.text("treat.category"),
    weight: care.treatWeight,
    maxStack: care.treatStack,
    run: useTreat,
  });
}

function cleanUp() {
  removeTreat?.();
  removeTreat = null;
}

module.exports = { LETTER: care.letterCost, setUp, cleanUp, isStarving, moodOf, spend, drain, feed, count, carried };
