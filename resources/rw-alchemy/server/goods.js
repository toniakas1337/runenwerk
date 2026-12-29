// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const Config = require("./config.js");
const { Locale, report, refuse } = require("./base.js");

const Inventory = Core.service("inventory");
const Jobs = Core.service("jobs", ["onDuty"]);
const School = Core.service("school", ["knows", "learned"]);

function count(player, item) {
  return Inventory.count(player, item);
}

function isAlchemist(player) {
  return Core.has("jobs") && Boolean(Jobs.onDuty(player, Config.job));
}

async function knows(characterId, recipe) {
  if (!recipe.topic || !Core.has("school")) return true;
  return Boolean(await School.knows(characterId, recipe.topic));
}

async function learned(characterId) {
  if (!Core.has("school")) return () => true;
  const topics = new Set(await School.learned(characterId));
  return (recipe) => !recipe.topic || topics.has(recipe.topic);
}

function needsOf(recipe) {
  return recipe.needs.map(({ id, amount }) => ({ ...Config.ingredients.get(id), amount }));
}

function hasNeeds(player, recipe) {
  return needsOf(recipe).every(({ item, amount }) => count(player, item) >= amount);
}

function obstacle(player, recipe, isKnown) {
  if (!isKnown) return Locale.text("brew.notLearned");
  if (recipe.isStrong && !isAlchemist(player)) return Locale.text("brew.onlyAlchemists");
  return hasNeeds(player, recipe) ? "" : Locale.text("brew.missing");
}

function takeNeeds(player, recipe) {
  return Inventory.swap(player, { take: needsOf(recipe).map(({ item, amount }) => ({ item, amount })) });
}

function returnNeeds(player, recipe) {
  return Inventory.swap(player, { give: needsOf(recipe).map(({ item, amount }) => ({ item, amount })) });
}

function hasRoom(player, recipe, amount) {
  return count(player, recipe.item) + amount <= recipe.carry;
}

function take(player, item, amount) {
  return Inventory.swap(player, { take: [{ item, amount }] });
}

async function give(player, item, amount) {
  try {
    return await Inventory.swap(player, { give: [{ item, amount }] });
  } catch (err) {
    report(err);
    return false;
  }
}

function recipe(id) {
  return Config.recipes.get(id) ?? refuse("brew.unknown");
}

module.exports = { count, isAlchemist, knows, learned, needsOf, obstacle, takeNeeds, returnNeeds, hasRoom, take, give, recipe };
