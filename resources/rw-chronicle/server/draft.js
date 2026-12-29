// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const { RESOURCE } = require("./config.js");

const MODULE = /^[a-z0-9][a-z0-9-]{0,47}$/;
const KIND = /^[a-z][A-Za-z0-9-]{0,23}$/;
const KEY = /^[A-Za-z0-9_-]+(\.[A-Za-z0-9_-]+)*$/;
const KEY_MAX = 96;
const MARK_MAX = 72;
const VALUES_MAX = 16;
const TEXT_MAX = 500;
const VISIBILITIES = ["public", "private"];

function demand(isValid, what) {
  if (!isValid) throw new Error(`Chronicle entry: ${what}`);
}

function isPlain(value) {
  if (typeof value === "string") return value.length <= TEXT_MAX;
  return typeof value === "boolean" || Number.isFinite(value);
}

function readValues(values) {
  demand(values !== null && typeof values === "object" && !Array.isArray(values), "values must be an object");
  const pairs = Object.entries(values).filter(([, value]) => value !== undefined && value !== null);
  demand(pairs.length <= VALUES_MAX, `at most ${VALUES_MAX} values`);
  demand(pairs.every(([, value]) => isPlain(value)), `values hold only numbers, booleans and texts up to ${TEXT_MAX} characters`);
  return Object.fromEntries(pairs);
}

function read(characterId, raw) {
  const { module = RESOURCE, kind, key, values = {}, at = Date.now(), visibility = "public", mark = "", routine = false } = raw ?? {};
  demand(Number.isInteger(characterId) && characterId > 0, "characterId must be the id of a character");
  demand(typeof module === "string" && MODULE.test(module), "module must be the name of a module");
  demand(typeof kind === "string" && KIND.test(kind), "kind must be a short word");
  demand(typeof key === "string" && key.length <= KEY_MAX && KEY.test(key), "key must be a key of the language file");
  demand(Number.isFinite(at) && at > 0, "at must be a time in milliseconds");
  demand(VISIBILITIES.includes(visibility), `visibility must be one of ${VISIBILITIES.join(", ")}`);
  demand(typeof mark === "string" && mark.length <= MARK_MAX, `mark must be a text up to ${MARK_MAX} characters`);
  return { module, kind, key, values: readValues(values), at, visibility, mark: mark ? `${module}:${mark}` : null, routine: routine === true };
}

module.exports = { read };
