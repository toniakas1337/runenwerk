// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { rules } = require("./config.js");
const { midnight } = require("./time.js");
const People = require("./people.js");
const Place = require("./place.js");
const Records = require("./records.js");
const Spots = require("./spots.js");

const Characters = Core.service("characters");
const Groups = Core.service("groups");
const Downed = Core.service("downed", ["is"]);
const School = Core.service("school", ["inClass"]);

const fights = new Map();
const lastHits = new Map();
let pairs = new Map();
let day = midnight(Date.now());

function pairKey(pranksterId, victimId) {
  return `${pranksterId}:${victimId}`;
}

function turnDay() {
  const today = midnight(Date.now());
  if (today === day) return;
  day = today;
  pairs = new Map();
}

function note(pranksterId, victimId, at = Date.now()) {
  turnDay();
  lastHits.set(victimId, Math.max(at, lastHits.get(victimId) ?? 0));
  if (at < day) return;
  const key = pairKey(pranksterId, victimId);
  pairs.set(key, (pairs.get(key) ?? 0) + 1);
}

async function load() {
  const from = Math.min(day, Date.now() - rules.victimPause);
  for (const { pranksterId, victimId, at } of await Records.hitsSince(from)) note(pranksterId, victimId, at);
}

function noteFight(playerId) {
  fights.set(playerId, Date.now());
}

function isFighting(player) {
  return Date.now() - (fights.get(player.id) ?? 0) < rules.fightPause;
}

function isHelpless(player, characterId) {
  return (Core.has("downed") && Downed.is(characterId) === true) || player.isDead?.() === true || player.isRagdoll?.() === true;
}

function isQuiet(here) {
  return rules.regions.some((word) => here.region.includes(word)) || Spots.isQuiet(here);
}

async function isBusy(player, characterId) {
  const [groups, inClass] = await Promise.all([Groups.of(player), !rules.inClass && Core.has("school") ? School.inClass(characterId) : false]);
  if (inClass === true) return "class";
  return groups.some(({ group }) => rules.groups.includes(String(group).toLowerCase())) ? "duel" : "";
}

function isOpenTo(pranksterId, player, character) {
  const here = Place.locate(player);
  if (!here || character.id === pranksterId || !Characters.isActive(player, character.id)) return false;
  if (People.isInvisible(player) || isHelpless(player, character.id) || isFighting(player) || isQuiet(here)) return false;
  if (player.getAnimalForm?.() || player.beastSeat?.()) return false;
  if (Date.now() - (lastHits.get(character.id) ?? 0) < rules.victimPause) return false;
  turnDay();
  return (pairs.get(pairKey(pranksterId, character.id)) ?? 0) < rules.samePairPerDay;
}

async function canHit(pranksterId, player, character) {
  if (!isOpenTo(pranksterId, player, character) || (await isBusy(player, character.id))) return false;
  return isOpenTo(pranksterId, player, character);
}

async function obstacle(player, character, here) {
  if (isHelpless(player, character.id)) return "helpless";
  if (isFighting(player)) return "fight";
  if (player.getAnimalForm?.() || player.beastSeat?.()) return "form";
  if (isQuiet(here)) return "quiet";
  return isBusy(player, character.id);
}

function sweep() {
  const now = Date.now();
  for (const [id, at] of lastHits) if (now - at >= rules.victimPause) lastHits.delete(id);
  for (const [id, at] of fights) if (now - at >= rules.fightPause) fights.delete(id);
}

module.exports = { load, note, noteFight, canHit, isOpenTo, obstacle, sweep };
