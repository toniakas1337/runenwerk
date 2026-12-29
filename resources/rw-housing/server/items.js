// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { chest } = require("./config.js");
const { Locale, report } = require("./base.js");

const Inventory = Core.service("inventory", ["knows", "list", "describe", "count", "swap", "give", "take"]);
const Alchemy = Core.service("alchemy", ["recipes", "ingredients"]);

const MISSING = "HMP_INVENTORY_NOT_ENOUGH";
const NO_ROOM = ["HMP_INVENTORY_FULL", "HMP_INVENTORY_OVERWEIGHT"];

const names = Locale.table("items.");

function alchemyNames() {
  if (!Core.has("alchemy")) return new Map();
  return new Map([...Alchemy.recipes(), ...Alchemy.ingredients()].map(({ item, name }) => [item, name]));
}

function rename(row, known) {
  return { ...row, name: known.get(row.item) ?? names[row.item] ?? row.name };
}

function isBlocked(item) {
  return chest.blocked.has(String(item).toLowerCase());
}

function describe(item) {
  const row = Inventory.describe(item);
  return row ? rename(row, alchemyNames()) : null;
}

function nameOf(item) {
  return describe(item)?.name ?? item;
}

async function carried(player) {
  const known = alchemyNames();
  const rows = await Inventory.list(player);
  return rows
    .filter((row) => !isBlocked(row.item))
    .map((row) => rename(row, known))
    .sort((a, b) => a.name.localeCompare(b.name, Locale.code));
}

async function count(player, item) {
  return Number(await Inventory.count(player, item)) || 0;
}

async function room(player, item) {
  const limit = describe(item)?.limit ?? null;
  return limit === null ? Infinity : Math.max(0, limit - (await count(player, item)));
}

async function take(player, item, amount) {
  try {
    if (Inventory.knows(item)) return (await Inventory.swap(player, { take: [{ item, amount }] })) === true;
    return (await Inventory.take(player, item, amount)) === true;
  } catch (err) {
    if (err?.code !== MISSING) report(err);
    return false;
  }
}

async function give(player, item, amount) {
  try {
    if (Inventory.knows(item)) return (await Inventory.swap(player, { give: [{ item, amount }] })) === true;
    return (await Inventory.give(player, item, amount)) === true;
  } catch (err) {
    if (!NO_ROOM.includes(err?.code)) report(err);
    return false;
  }
}

module.exports = { isBlocked, describe, nameOf, carried, count, room, take, give };
