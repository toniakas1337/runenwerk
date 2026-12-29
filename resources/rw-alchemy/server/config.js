// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const Defaults = require("./defaults.js");

const RESOURCE = "rw-alchemy";
const ID = /^[a-z][a-z0-9-]{0,23}$/;
const COLOR = /^#[0-9a-f]{6}$/i;
const PLAIN_COLOR = "#5b8fe8";
const RECIPES_MAX = 8;
const RESERVED = ["cauldron", "shelf"];

const raw = Core.config(RESOURCE, Defaults);
const Locale = Core.locale(RESOURCE);
const names = { ingredients: Locale.table("ingredients."), recipes: Locale.table("recipes.") };

function whole(value, fallback, min, max) {
  return Number.isInteger(value) && value >= min && value <= max ? value : fallback;
}

function number(value, fallback, min, max) {
  return Number.isFinite(value) && value >= min && value <= max ? value : fallback;
}

function nameOf(kind, id, own) {
  return String(own ?? names[kind][id] ?? id).slice(0, 40);
}

function readIngredient([id, value]) {
  if (!ID.test(id) || RESERVED.includes(id) || typeof value?.item !== "string" || !value.item) return null;
  return {
    id,
    name: nameOf("ingredients", id, value.name),
    item: value.item,
    amount: whole(value.amount, 1, 1, 20),
    isForagable: value.foragable === true,
    respawnMs: number(value.respawnMin, gathering.respawnMs / 60000, 0.1, 1440) * 60000,
  };
}

function readNeeds(value) {
  const needs = Object.entries(value ?? {}).map(([id, amount]) => ({ id, amount }));
  const isValid = needs.length > 0 && needs.every(({ id, amount }) => ingredients.has(id) && whole(amount, 0, 1, 20) > 0);
  return isValid ? needs : null;
}

function readRecipe([id, value]) {
  const needs = readNeeds(value?.ingredients);
  if (!ID.test(id) || !needs || typeof value.item !== "string" || !value.item) {
    console.warn(`[${RESOURCE}] The recipe ${id} in the settings is incomplete or needs an unknown ingredient, it is left out`);
    return null;
  }
  const price = whole(value.price, 5, 2, 100000);
  return {
    id,
    name: nameOf("recipes", id, value.name),
    topic: String(value.topic ?? ""),
    item: value.item,
    needs,
    amount: whole(value.yield, 1, 1, 20),
    brewMs: number(value.seconds, 60, 1, 86400) * 1000,
    isStrong: value.strong === true,
    price,
    fallback: Math.min(whole(value.fallback, 1, 0, 100000), price - 1),
    carry: whole(value.carry, 12, 1, 999),
    color: COLOR.test(value.color) ? value.color : PLAIN_COLOR,
    wheelLock: String(value.wheelLock ?? ""),
  };
}

const gathering = {
  perDay: whole(raw.gathering.perDay, 20, 1, 1000),
  actionMs: number(raw.gathering.seconds, 4, 1, 60) * 1000,
  respawnMs: number(raw.gathering.respawnMin, 15, 0.1, 1440) * 60000,
  clip: String(raw.gathering.clip ?? ""),
};
const marks = whole(raw.brewing.marks, 3, 1, 5);
const brewing = {
  lapMs: number(raw.brewing.lapSeconds, 7, 3, 30) * 1000,
  marks,
  needed: Math.min(whole(raw.brewing.needed, 2, 0, 5), marks),
  window: number(raw.brewing.windowDegrees, 9, 3, 20),
  bonus: whole(raw.brewing.bonus, 1, 0, 10),
  clip: String(raw.brewing.clip ?? ""),
};
const trade = {
  onlyAlchemists: raw.trade.onlyAlchemists !== false,
  maxPrice: whole(raw.trade.maxPrice, 50, 1, 100000),
  distanceCm: number(raw.trade.distanceM, 4, 1, 50) * 100,
  answerMs: number(raw.trade.answerSeconds, 30, 5, 300) * 1000,
  shopPerDay: whole(raw.trade.shopPerDay, 6, 0, 1000),
  shelfMax: whole(raw.trade.shelfPerAlchemist, 30, 1, 1000),
};
const ingredients = new Map(
  Object.entries(raw.ingredients).map(readIngredient).filter(Boolean).map((entry) => [entry.id, entry]),
);
const recipes = new Map(
  Object.entries(raw.recipes).map(readRecipe).filter(Boolean).slice(0, RECIPES_MAX).map((entry) => [entry.id, entry]),
);

function dropUnknown(knows) {
  for (const { id, item } of [...ingredients.values()]) {
    if (knows(item)) continue;
    ingredients.delete(id);
    console.warn(`[${RESOURCE}] The game does not know the item ${item}, the ingredient ${id} is left out`);
  }
  for (const { id, item, needs } of [...recipes.values()]) {
    if (knows(item) && needs.every((need) => ingredients.has(need.id))) continue;
    recipes.delete(id);
    console.warn(`[${RESOURCE}] The recipe ${id} is left out, its potion ${item} or one of its ingredients is missing in the game`);
  }
}

function recipeOfItem(item) {
  return [...recipes.values()].find((recipe) => recipe.item === item) ?? null;
}

module.exports = {
  RESOURCE,
  permission: String(raw.permission),
  job: String(raw.job),
  gathering,
  brewing,
  trade,
  ingredients,
  recipes,
  dropUnknown,
  recipeOfItem,
};
