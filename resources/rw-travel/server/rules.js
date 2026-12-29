// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { RESOURCE } = require("./config.js");
const { Locale, Refusal, refuse, plays } = require("./base.js");
const Fights = require("./fights.js");
const Places = require("./places.js");

const Admin = Core.service("admin", ["isNoclip"]);
const Downed = Core.service("downed", ["is", "isWeak"]);
const Groups = Core.service("groups", ["has"]);

const DUEL_GROUP = "duelist";

let isWeaknessReported = false;

function isUnconscious(player, characterId) {
  if (player.isDead?.() === true || player.isRagdoll?.() === true) return true;
  return Core.has("downed") && Downed.is(characterId) === true;
}

function isWeak(characterId) {
  if (!Core.has("downed")) return false;
  try {
    return Downed.isWeak(characterId) === true;
  } catch (err) {
    if (!isWeaknessReported) console.warn(`[${RESOURCE}] Weakened characters can travel, the service downed does not tell who is weak: ${err.message}`);
    isWeaknessReported = true;
    return false;
  }
}

function isFrozen(player) {
  return (player.holds?.() ?? []).length > 0;
}

function isNoclip(player) {
  return Core.has("admin") && Admin.isNoclip(player) === true;
}

async function check(player, character, from) {
  const isDuelling = Core.has("groups") && plays(player, character.id) && (await Groups.has(player, DUEL_GROUP)) === true;
  if (!plays(player, character.id)) refuse("journey.cancelled");
  if (isUnconscious(player, character.id)) refuse("blocks.unconscious");
  if (isWeak(character.id)) refuse("blocks.weak");
  if (isDuelling) refuse("blocks.duel");
  if (isFrozen(player)) refuse("blocks.frozen");
  if (isNoclip(player)) refuse("blocks.noclip");
  const seconds = Fights.secondsLeft(player.id);
  if (seconds > 0) throw new Refusal(Locale.plural("blocks.fight", seconds));
  if (!Places.isAt(player, from)) refuse("journey.left");
}

module.exports = { check };
