// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { entrance } = require("./config.js");
const { Locale, DAY_MS, refuse, refuseCount, safe, send, locate, distance } = require("./base.js");
const Blocks = require("./blocks.js");
const Log = require("./log.js");
const Room = require("./room.js");
const Signs = require("./signs.js");
const Store = require("./store.js");
const Travel = require("./travel.js");
const Words = require("./words.js");

const Characters = Core.service("characters");

const REACH_SPARE = 60;

const shown = new Map();

function isCastle({ area, region }) {
  const name = region.toLowerCase();
  if (area.toLowerCase() !== Travel.OVERLAND.toLowerCase()) return false;
  return entrance.regions.includes(name) || entrance.prefixes.some((prefix) => name.startsWith(prefix));
}

function daysUntilMove(society) {
  if (!society.entrance) return 0;
  return Math.max(0, Math.ceil((society.movedAt + entrance.moveDays * DAY_MS - Date.now()) / DAY_MS));
}

async function place(player, character, society, order) {
  const hint = Words.read(order.hint, "hint");
  const days = daysUntilMove(society);
  if (days > 0) refuseCount("entrance.tooSoon", days);
  const here = locate(player);
  if (!here || here.world !== 0 || !isCastle(here)) refuse("entrance.notHere");
  await Blocks.check(player, character.id);
  await Store.moveEntrance(society, here, hint);
  await Log.add({ societyId: society.id, kind: "entrance", actorId: character.id, detail: here.region });
  return Locale.text("entrance.placed");
}

async function describe(character, society, order) {
  await Store.set(society, "hint", Words.read(order.hint, "hint"));
  await Log.add({ societyId: society.id, kind: "hint", actorId: character.id, detail: society.hint });
  return Locale.text("entrance.described");
}

function nearest(player, societies, reach) {
  const here = locate(player);
  return societies
    .map((society) => ({ society, far: distance(here, society.entrance) }))
    .filter(({ far }) => far <= reach)
    .sort((a, b) => a.far - b.far)[0]?.society;
}

function within(player, societies) {
  const here = locate(player);
  return societies.filter((society) => distance(here, society.entrance) <= entrance.reach + REACH_SPARE);
}

function describeSign(society) {
  const { x, y, z, yaw } = society.entrance;
  return {
    place: { x, y, z, yaw },
    lines: Signs[society.sign],
    sizeCm: entrance.signCm,
    aheadCm: entrance.aheadCm,
    reach: entrance.reach,
    label: Locale.text("entrance.label"),
  };
}

function show(player, characterId) {
  const society = nearest(player, Store.of(characterId), entrance.show);
  const mark = society ? `${society.id}:${society.movedAt}` : "";
  if ((shown.get(player.id) ?? "") === mark) return;
  shown.set(player.id, mark);
  send(player, "entrance", society ? describeSign(society) : { place: null });
}

function look() {
  for (const { player, character } of Characters.sessions()) if (character) show(player, character.id);
}

function hide(player) {
  if (shown.get(player.id)) send(player, "entrance", { place: null });
  shown.delete(player.id);
}

async function goIn(player, character, society) {
  if (!society.members.has(character.id)) refuse("society.gone");
  if (!within(player, [society]).length) refuse("entrance.tooFar");
  await Blocks.check(player, character.id);
  if (!society.members.has(character.id)) refuse("society.gone");
  Room.enter(player, character.id, society);
}

async function use(player, character) {
  const society = nearest(player, Store.of(character.id), entrance.reach + REACH_SPARE);
  if (society) await goIn(player, character, society);
}

function distanceTo(player, society) {
  const far = distance(locate(player), society.entrance);
  return Number.isFinite(far) ? Math.round(far / 100) : null;
}

function setUp() {
  setInterval(safe(look), entrance.lookMs);
}

module.exports = { setUp, place, describe, use, goIn, within, hide, daysUntilMove, distanceTo };
