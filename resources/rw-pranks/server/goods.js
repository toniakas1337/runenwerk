// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { RESOURCE, CM_PER_METRE, goods: raw, carried } = require("./config.js");
const { Locale, attempt } = require("./base.js");

const Inventory = Core.service("inventory", ["register", "count", "give", "take"]);

const ID = /^[a-z0-9][a-z0-9:_-]{0,63}$/;
const ASSET = /^\/Game\/[\w/-]+\.\w+$/;
const KINDS = ["thrown", "aimed", "trap"];
const SECONDS_MAX = 15;
const PRICE_MAX = 100000;
const FAME_MAX = 100;
const RADIUS_MAX = 20;

const texts = Locale.table("items.");
const goods = new Map();
let removers = [];

function isBetween(value, from, to) {
  return typeof value === "number" && value >= from && value <= to;
}

function isAsset(value) {
  return value === undefined || ASSET.test(value);
}

function problemWith(id, good) {
  if (!ID.test(id)) return "the id is not valid";
  if (!KINDS.includes(good.kind)) return `kind must be one of ${KINDS.join(", ")}`;
  if (!isBetween(good.price, 0, PRICE_MAX) || !Number.isInteger(good.price)) return "price must be a whole number";
  if (!isBetween(good.fame, 0, FAME_MAX) || !Number.isInteger(good.fame)) return "fame must be a whole number";
  if (!isBetween(good.radiusM, 0.3, RADIUS_MAX)) return `radiusM must be between 0.3 and ${RADIUS_MAX}`;
  if (!isBetween(good.throwM ?? 0, 0, RADIUS_MAX)) return `throwM must be between 0 and ${RADIUS_MAX}`;
  if (!isBetween(good.victim?.seconds, 1, SECONDS_MAX)) return `victim.seconds must be between 1 and ${SECONDS_MAX}`;
  const paths = [good.effect?.path, good.sign?.path, good.bait?.path, good.victim.ability, ...(good.victim.clips ?? [])];
  return paths.every(isAsset) ? "" : "a path is not an asset path";
}

function describe(id, good) {
  return {
    ...good,
    id,
    radius: good.radiusM * CM_PER_METRE,
    reach: (good.throwM ?? 0) * CM_PER_METRE,
    name: good.name || texts[`${id}.name`] || id,
    text: good.text || texts[`${id}.text`] || "",
    hit: good.hit || texts[`${id}.hit`] || Locale.text("hit"),
  };
}

function load() {
  for (const [id, good] of Object.entries(raw)) {
    if (!good) continue;
    const problem = problemWith(id, good);
    if (problem) console.warn(`[${RESOURCE}] The prank ${id} is left out: ${problem}`);
    else goods.set(id, describe(id, good));
  }
}

function offer(good, use) {
  return attempt(() =>
    Inventory.register({
      id: good.id,
      module: RESOURCE,
      name: good.name,
      text: good.text,
      category: Locale.text("items.category"),
      weight: carried.weight,
      maxStack: carried.maxStack,
      run: (player) => use(player, good.id),
    }),
  );
}

function setUp(use) {
  load();
  if (!Core.has("inventory")) {
    console.warn(`[${RESOURCE}] No inventory service, pranks cannot be carried`);
    return;
  }
  removers = [...goods.values()].map((good) => offer(good, use)).filter((remove) => typeof remove === "function");
}

function cleanUp() {
  for (const remove of removers) attempt(remove);
  removers = [];
}

function priceOf(good) {
  return Core.has("money") ? good.price : 0;
}

async function count(player, good) {
  return Core.has("inventory") ? Number(await Inventory.count(player, good.id)) || 0 : 0;
}

async function list(player) {
  const all = [...goods.values()];
  const counts = await Promise.all(all.map((good) => count(player, good)));
  return all.map((good, n) => ({ id: good.id, name: good.name, text: good.text, kind: good.kind, price: priceOf(good), amount: counts[n] }));
}

async function give(player, good) {
  return Core.has("inventory") && (await Inventory.give(player, good.id, 1, { module: RESOURCE, reason: "bought" })) === true;
}

async function take(player, good) {
  return Core.has("inventory") && (await Inventory.take(player, good.id, 1, { module: RESOURCE, reason: "pranked" })) === true;
}

function names() {
  return [...goods.values()].map(({ id, name }) => ({ id, name }));
}

module.exports = { names, setUp, cleanUp, list, give, take, priceOf, get: (id) => goods.get(id) ?? null, amount: () => goods.size };
