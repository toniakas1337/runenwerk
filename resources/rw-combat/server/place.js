// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const School = Core.service("school", ["inClass"]);
const Config = require("./defaults.js");
const Downed = require("./downed.js");
const { report, safe } = require("./util.js");

const CLASS_TICK_MS = 2000;
const MIN_HEALTH = 1;
const UNKNOWN = { characterId: null, inCastle: null, inClass: false };

const places = new Map();
let isSchoolReported = false;

function readCastle(location) {
  const area = String(location.areaId ?? "").trim().toLowerCase();
  const region = String(location.regionId ?? "").trim().toLowerCase();
  const { prefixes, regions, areas } = Config.castle;
  if (areas.includes(area) || regions.includes(region)) return true;
  if (prefixes.some((prefix) => region.startsWith(prefix))) return true;
  return region ? false : null;
}

function note(player, reported) {
  if (!player) return;
  const location = reported === undefined ? player.location?.() : reported;
  const old = places.get(player.id) ?? UNKNOWN;
  places.set(player.id, { ...old, inCastle: location ? readCastle(location) : null });
}

function enter(player, character) {
  note(player);
  const place = places.get(player.id);
  if (place.characterId !== character.id) places.set(player.id, { ...place, characterId: character.id, inClass: false });
}

function leave(player) {
  const old = player ? places.get(player.id) : null;
  if (old) places.set(player.id, { ...old, characterId: null, inClass: false });
}

function forget(player) {
  if (player) places.delete(player.id);
}

function setInClass(playerId, characterId, inClass) {
  const place = places.get(playerId);
  if (place?.characterId === characterId && place.inClass !== inClass) places.set(playerId, { ...place, inClass });
}

function reportSchool(err) {
  if (!isSchoolReported) report(err);
  isSchoolReported = true;
}

function askSchool(playerId, characterId) {
  try {
    Promise.resolve(School.inClass(characterId)).then((answer) => {
      isSchoolReported = false;
      setInClass(playerId, characterId, answer === true);
    }, reportSchool);
  } catch (err) {
    reportSchool(err);
    setInClass(playerId, characterId, false);
  }
}

function checkClasses() {
  const hasSchool = Core.has("school");
  for (const [playerId, place] of places) {
    if (place.characterId === null) continue;
    if (hasSchool) askSchool(playerId, place.characterId);
    else setInClass(playerId, place.characterId, false);
  }
}

function decide(hit) {
  if (Downed.isDown(hit.victim) || Downed.isDown(hit.attacker)) return false;
  const attacker = places.get(hit.attacker);
  const victim = places.get(hit.victim);
  if (!attacker || !victim) return undefined;
  if (attacker.inClass && victim.inClass) return { allow: true, minHealth: MIN_HEALTH };
  if (attacker.inCastle === false && victim.inCastle === false) return true;
  return undefined;
}

function deny() {
  return false;
}

function setUp() {
  for (const player of PlayerManager.getAll()) note(player);
  setInterval(safe(checkClasses), CLASS_TICK_MS);
}

module.exports = { setUp, note, enter, leave, forget, decide, deny };
