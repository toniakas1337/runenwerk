// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { grace } = require("./config.js");
const Clock = require("./clock.js");
const People = require("./people.js");
const Place = require("./place.js");

const Downed = Core.service("downed", ["is"]);
const School = Core.service("school", ["inClass"]);

const freeUntil = new Map();

function spare(characterId, until) {
  freeUntil.set(characterId, Math.max(until, freeUntil.get(characterId) ?? 0));
}

function arrive(characterId) {
  spare(characterId, Date.now() + grace.arrival);
}

function isInClass(characterId) {
  if (!Core.has("school") || School.inClass(characterId) !== true) return false;
  spare(characterId, Date.now() + grace.afterClass);
  return true;
}

function isOut(player, person, night) {
  if (!person || person.isExempt || !night.isOn || !Clock.isCurfew() || People.isInvisible(player)) return false;
  if (isInClass(person.id)) return false;
  const now = Date.now();
  if (now < night.since + grace.start || now < (freeUntil.get(person.id) ?? 0)) return false;
  if (Core.has("downed") && Downed.is(person.id)) return false;
  const here = Place.locate(player);
  return Boolean(here?.isInCastle) && !Place.isAllowed(here, person.house);
}

module.exports = { arrive, isInClass, isOut, forget: (characterId) => freeUntil.delete(characterId) };
