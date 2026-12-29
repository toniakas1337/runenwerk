// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const { RESOURCE, isPath } = require("./config.js");
const { refuse } = require("./base.js");
const Defaults = require("./defaults.js");
const Store = require("./store.js");

const FILE = "models";
const SCALE = { min: 0.01, max: 20 };
const TURN_MAX = 180;
const LIFT_MAX = 100;

let own = {};

function between(value, min, max) {
  return typeof value === "number" && value >= min && value <= max;
}

function readModel(raw) {
  if (!isPath(raw?.path)) return null;
  const hasScale = raw.scale !== null && raw.scale !== undefined;
  if (hasScale && !between(raw.scale, SCALE.min, SCALE.max)) return null;
  const turn = raw.turn ?? 0;
  const lift = raw.lift ?? 0;
  if (!between(turn, -TURN_MAX, TURN_MAX) || !between(lift, -LIFT_MAX, LIFT_MAX)) return null;
  return { path: raw.path, turn, lift, ...(hasScale ? { scale: raw.scale } : {}) };
}

function load() {
  const { models } = Store.load(FILE, { models: {} });
  const entries = Object.entries(models ?? {}).map(([id, raw]) => [id, readModel(raw)]);
  for (const [id, model] of entries) if (!model) console.warn(`[${RESOURCE}] The model saved for ${id} is not usable and is left out`);
  own = Object.fromEntries(entries.filter(([, model]) => model));
}

function keep(next) {
  Store.save(FILE, { models: next });
  own = next;
}

function set(id, raw) {
  const model = readModel(raw) ?? refuse("badModel");
  keep({ ...own, [id]: model });
}

function reset(id) {
  keep(Object.fromEntries(Object.entries(own).filter(([key]) => key !== id)));
}

function describe(id) {
  if (Object.hasOwn(own, id)) return { origin: "own", model: own[id] };
  if (Object.hasOwn(Defaults, id)) return { origin: "preset", model: Defaults[id] };
  return { origin: "none", model: null };
}

module.exports = { load, set, reset, describe, all: () => ({ ...Defaults, ...own }) };
