// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const Inventory = Core.service("inventory", ["knows", "register", "count", "give", "take"]);
const Config = require("./defaults.js");
const Values = require("./values.js");
const { report } = require("./util.js");

const { RESOURCE } = Config;
const OWN_ID = /^[a-z0-9][a-z0-9:_-]{0,63}$/;
const DRINK = "drink";
const CHANNEL = "PartialBody";
const EATEN = { module: RESOURCE, reason: "eaten" };
const PACKED = { module: RESOURCE, reason: "packed at an inn" };

const Locale = Core.locale(RESOURCE);
const names = Locale.table("items.");
const items = new Map();
let removers = [];

function describe(raw) {
  return {
    ...raw,
    name: raw.name || names[`${raw.id}.name`] || raw.id.replace(/_/g, " "),
    text: raw.text || names[`${raw.id}.text`] || "",
  };
}

function hasInventory() {
  return Core.has("inventory");
}

function gesture(player, kind) {
  const path = kind === DRINK ? Config.gestures.drink : Config.gestures.eat;
  if (!path || typeof player.playAbility !== "function") return;
  try {
    player.playAbility(path, CHANNEL);
  } catch (err) {
    report(err);
  }
}

function consume(player, item, isQuiet) {
  const view = Values.nourish(player, item, `item:${item.id}`, isQuiet);
  if (view) gesture(player, item.kind);
  return view;
}

function use(player, id) {
  const item = items.get(id);
  if (!item || !Values.get(player)) throw new Error(`Item ${id} needs an active character to be used`);
  consume(player, item, false);
}

function offer(item) {
  try {
    if (Inventory.knows(item.id)) return null;
    if (!OWN_ID.test(item.id)) {
      console.warn(`[${RESOURCE}] The item id ${item.id} is neither known to the game nor a valid own id, it cannot be carried`);
      return null;
    }
    return Inventory.register({
      id: item.id,
      module: RESOURCE,
      name: item.name,
      text: item.text,
      category: Locale.text("items.category"),
      weight: Config.carried.weight,
      maxStack: Config.carried.maxStack,
      run: (player) => use(player, item.id),
    });
  } catch (err) {
    report(err);
    return null;
  }
}

function setUp() {
  for (const raw of Config.items) items.set(raw.id, describe(raw));
  if (!hasInventory()) {
    console.warn(`[${RESOURCE}] No inventory service, food and drink cannot be carried`);
    return;
  }
  removers = [...items.values()].map(offer).filter((remove) => typeof remove === "function");
}

function cleanUp() {
  for (const remove of removers) {
    try {
      remove();
    } catch (err) {
      report(err);
    }
  }
  removers = [];
}

async function count(player, item) {
  try {
    return Number(await Inventory.count(player, item.id)) || 0;
  } catch (err) {
    report(err);
    return 0;
  }
}

async function carried(player) {
  if (!hasInventory()) return [];
  const all = [...items.values()];
  const counts = await Promise.all(all.map((item) => count(player, item)));
  return all.map((item, position) => ({ id: item.id, name: item.name, kind: item.kind, count: counts[position] })).filter((row) => row.count > 0);
}

async function eat(player, id) {
  const item = items.get(id);
  if (!item || !hasInventory()) return null;
  if (!(await Inventory.take(player, item.id, 1, EATEN))) return null;
  return consume(player, item, true) ? item : null;
}

async function pack(player, item) {
  return hasInventory() && (await Inventory.give(player, item.id, 1, PACKED)) === true;
}

function menu() {
  return [...items.values()].map(({ id, name, text, kind, price }) => ({ id, name, text, kind, price }));
}

module.exports = { setUp, cleanUp, carried, eat, pack, consume, gesture, menu, hasInventory, get: (id) => items.get(id) ?? null };
