// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { refuse, refuseCount, plays } = require("./base.js");
const Fights = require("./fights.js");

const Admin = Core.service("admin", ["isNoclip"]);
const Downed = Core.service("downed", ["is", "isWeak"]);
const Groups = Core.service("groups", ["has"]);

const DUEL_GROUP = "duelist";

function isUnconscious(player, characterId) {
  if (player.isDead?.() === true || player.isRagdoll?.() === true) return true;
  return Core.has("downed") && Downed.is(characterId) === true;
}

function isWeak(characterId) {
  return Core.has("downed") && Downed.isWeak(characterId) === true;
}

function isNoclip(player) {
  return Core.has("admin") && Admin.isNoclip(player) === true;
}

async function check(player, characterId) {
  const isDuelling = Core.has("groups") && (await Groups.has(player, DUEL_GROUP)) === true;
  if (!plays(player, characterId)) refuse("failed");
  if (isUnconscious(player, characterId)) refuse("blocks.unconscious");
  if (isWeak(characterId)) refuse("blocks.weak");
  if (isDuelling) refuse("blocks.duel");
  if ((player.holds?.() ?? []).length > 0) refuse("blocks.frozen");
  if (isNoclip(player)) refuse("blocks.noclip");
  const seconds = Fights.secondsLeft(player.id);
  if (seconds > 0) refuseCount("blocks.fight", seconds);
}

module.exports = { check };
