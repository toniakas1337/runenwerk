// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { tenants } = require("./config.js");
const { refuse, refuseCount, plays } = require("./base.js");
const Fights = require("./fights.js");

const Downed = Core.service("downed", ["is"]);
const Groups = Core.service("groups", ["has"]);
const Jobs = Core.service("jobs", ["positions"]);

const DUEL_GROUP = "duelist";

function isUnconscious(player, characterId) {
  if (player.isDead?.() === true || player.isRagdoll?.() === true) return true;
  return Core.has("downed") && Downed.is(characterId) === true;
}

async function checkWalk(player, character) {
  const isDuelling = Core.has("groups") && (await Groups.has(player, DUEL_GROUP)) === true;
  if (!plays(player, character.id)) refuse("noCharacter");
  if (isUnconscious(player, character.id)) refuse("door.unconscious");
  if (isDuelling) refuse("door.duel");
  if ((player.holds?.() ?? []).length > 0) refuse("door.frozen");
  const seconds = Fights.secondsLeft(player.id);
  if (seconds > 0) refuseCount("door.fight", seconds);
}

async function hasGroup(player) {
  if (!Core.has("groups")) return false;
  for (const group of tenants.groups) if (await Groups.has(player, group)) return true;
  return false;
}

async function hasJob(characterId) {
  if (!tenants.jobs.length || !Core.has("jobs")) return false;
  return (await Jobs.positions(characterId)).some(({ job }) => tenants.jobs.includes(job));
}

async function mayRent(player, characterId) {
  if (!tenants.groups.length && !tenants.jobs.length) return true;
  return (await hasGroup(player)) || hasJob(characterId);
}

module.exports = { checkWalk, mayRent };
