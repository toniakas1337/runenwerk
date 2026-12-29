// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { boards, slip } = require("./config.js");
const { attempt } = require("./base.js");
const Place = require("./place.js");

const Characters = Core.service("characters");
const Admin = Core.service("admin", ["isNoclip"]);
const Downed = Core.service("downed", ["is"]);
const Groups = Core.service("groups", ["of"]);
const Jobs = Core.service("jobs", ["onDuty", "positions"]);
const School = Core.service("school", ["inClass"]);

const NEAR_MAX = 8;

async function hasJob(player, { jobs, onlyOnDuty }) {
  if (!Core.has("jobs")) return false;
  if (jobs.some((job) => Jobs.onDuty(player, job))) return true;
  return !onlyOnDuty && (await Jobs.positions(player)).some(({ job }) => jobs.includes(job));
}

async function isWarden(player) {
  const { wardens } = boards;
  if (Core.has("groups") && (await Groups.of(player)).some(({ group }) => wardens.groups.includes(group))) return true;
  return hasJob(player, wardens);
}

function isUnseen(player) {
  return player.isVisible?.() === false || (Core.has("admin") && Admin.isNoclip(player) === true);
}

function isDown(characterId) {
  return Core.has("downed") && Downed.is(characterId) === true;
}

function canListen(player, characterId) {
  return attempt(() => !isUnseen(player) && !isDown(characterId) && !(Core.has("school") && School.inClass(characterId)), false);
}

function near(player, characterId) {
  const here = Place.locate(player);
  return Characters.sessions()
    .filter((session) => session.character && session.character.id !== characterId && !attempt(() => isUnseen(session.player), true))
    .map((session) => ({ player: session.player, character: session.character, gap: Place.distance(here, Place.locate(session.player)) }))
    .filter(({ gap }) => gap <= slip.reach)
    .sort((a, b) => a.gap - b.gap)
    .slice(0, NEAR_MAX);
}

function byAccount(account) {
  return Characters.sessions().find((session) => session.account.id === account)?.player ?? null;
}

module.exports = { isWarden, isDown, canListen, near, byAccount };
