// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const { RESOURCE, kinds: wanted, looksMax, company } = require("./config.js");
const { Locale, report } = require("./base.js");

const FOLLOW = "follow";
const SHOULDER = "shoulder";

const names = Locale.table("kinds.");
const kinds = new Map();

function readList(read) {
  try {
    return new Map(read().map((entry) => [entry.id, entry]));
  } catch (err) {
    report(err);
    return new Map();
  }
}

function looksOf(entries) {
  const lists = entries.map(({ colors }) => colors.filter(({ effect }) => !effect).map(({ id }) => id));
  const [first = [], ...others] = lists;
  return first.filter((id) => others.every((list) => list.includes(id))).slice(0, looksMax);
}

function describe(kind, perches, beasts) {
  const perch = perches.get(kind.species);
  const beast = beasts.get(kind.species);
  const places = kind.places.filter((place) => (place === FOLLOW ? beast : perch));
  if (!places.length) {
    console.warn(`[${RESOURCE}] The game cannot show the species ${kind.species}, the kind ${kind.id} is not for sale`);
    return null;
  }
  const looks = looksOf([perch, beast].filter(Boolean));
  if (!looks.length) {
    console.warn(`[${RESOURCE}] The game names no look for the species ${kind.species}, the kind ${kind.id} is not for sale`);
    return null;
  }
  return {
    ...kind,
    places,
    looks,
    hasPerch: Boolean(perch),
    canFly: beast?.canFly === true,
    name: kind.name || names[`${kind.id}.name`] || kind.id,
    phrase: kind.name || names[`${kind.id}.phrase`] || kind.id,
    text: kind.text || names[`${kind.id}.text`] || "",
  };
}

function setUp() {
  const perches = readList(() => Player.perches());
  const beasts = readList(() => Beast.catalog());
  kinds.clear();
  for (const raw of wanted) {
    const kind = describe(raw, perches, beasts);
    if (kind) kinds.set(kind.id, kind);
  }
}

function get(id) {
  return kinds.get(id) ?? null;
}

function placeFor(id, place) {
  const places = get(id)?.places ?? [];
  return places.includes(place) ? place : (places[0] ?? SHOULDER);
}

function perchOf({ kind, look }) {
  const found = get(kind);
  if (!found?.hasPerch) return null;
  const { species, pose, size } = found;
  return { species, color: look, pose, ...(size ? { size } : {}) };
}

function beastOf({ kind, look, name }) {
  const { species, scale } = get(kind);
  return { species, options: { color: look, name, ...(scale ? { scale } : {}) } };
}

function followOptions({ kind }) {
  return { gait: company.gait, teleportBeyondCm: company.catchUp, ...(get(kind).canFly ? { air: true } : {}) };
}

module.exports = { FOLLOW, SHOULDER, setUp, get, all: () => [...kinds.values()], placeFor, perchOf, beastOf, followOptions };
