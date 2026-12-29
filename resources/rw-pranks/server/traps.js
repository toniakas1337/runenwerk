// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const { RESOURCE, SECOND_MS, traps: settings } = require("./config.js");
const { attempt, run } = require("./base.js");
const Place = require("./place.js");
const Show = require("./show.js");

const PREFIX = `${RESOURCE}:trap:`;

const traps = new Map();
let serial = 0;

function clear(key) {
  const trap = traps.get(key);
  if (!trap) return false;
  traps.delete(key);
  clearTimeout(trap.timer);
  attempt(() => Zone.destroy(key));
  trap.remove();
  return true;
}

function watch(trap) {
  const { spot, good, key } = trap;
  attempt(() => Zone.create(key, { type: "sphere", center: { x: spot.x, y: spot.y, z: spot.z }, radius: good.radius }, { virtualWorld: spot.world, map: spot.map }));
}

function arm(key) {
  const trap = traps.get(key);
  if (!trap) return;
  traps.set(key, { ...trap, timer: setTimeout(() => clear(key), settings.last) });
  watch(trap);
}

function lay(owner, good, spot) {
  serial += 1;
  const key = `${PREFIX}${serial}`;
  const remove = Show.lay(spot, good, Math.ceil((settings.arm + settings.last) / SECOND_MS));
  traps.set(key, { key, owner, good, spot, remove, timer: setTimeout(() => run(() => arm(key)), settings.arm) });
}

function ownedBy(characterId) {
  return [...traps.values()].filter(({ owner }) => owner.id === characterId);
}

function around(here, radius) {
  return [...traps.values()].filter(({ spot }) => Place.distance(here, spot) <= radius);
}

function obstacle(characterId, spot) {
  if (ownedBy(characterId).length >= settings.perCharacter) return "tooManyOwn";
  if (traps.size >= settings.total || around(spot, settings.area).length >= settings.perArea) return "tooManyHere";
  return "";
}

function clearAll(list) {
  return list.filter(({ key }) => clear(key)).length;
}

module.exports = {
  lay,
  clear,
  obstacle,
  around,
  ownedBy,
  get: (key) => traps.get(key) ?? null,
  clearAround: (here, radius) => clearAll(around(here, radius)),
  clearOf: (characterId) => clearAll(ownedBy(characterId)),
  cleanUp: () => clearAll([...traps.values()]),
};
