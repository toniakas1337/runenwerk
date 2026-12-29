// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { RESOURCE, room } = require("./config.js");
const { Locale, report, safe, refuse, isConnected, plays, send, inform, locate } = require("./base.js");
const Store = require("./store.js");
const Travel = require("./travel.js");

const Characters = Core.service("characters");
const Pvp = Core.service("pvp", ["registerRule"]);

const WORLD_BASE = 73000;
const RULE_PRIORITY = 3500;
const ENTER_TIMEOUT_MS = 60000;
const ARRIVE_MS = 2500;
const UNLOAD_MS = 5000;
const CASTLE_DOOR = { x: 348658, y: -458032, z: -79920 };
const DOOR_REACH = 3000;
const EXPANSIONS = [["Nurture_SancExpansion01"], ["Nurture_SancExpansion02"], ["Nurture_SancExpansion03", "DEV_Nurture_SancExpansion03Available"]];
const DRESSINGS = ["Nurture_SancInitialDressing01", "Nurture_SancInitialDressing02", "Nurture_SancInitialDressing03", "Nurture_SancInitialDressing04"];
const OTHER_LOCKS = ["Nurture_BiomeUnlock_Forest", "Nurture_BiomeUnlock_Grasslands", "Nurture_BiomeUnlock_Coastal", "Nurture_BiomeUnlock_Swamp", "SanctuaryLightingAvailable"];

const visits = new Map();
const late = new Map();
const strays = new Map();
const guestTimers = new Map();

function layoutOf(society) {
  const expansions = EXPANSIONS.flatMap((locks, index) => locks.map((lock) => [lock, index < room.expansions]));
  const dressings = DRESSINGS.map((lock, index) => [lock, index < room.dressing]);
  const others = OTHER_LOCKS.map((lock) => [lock, false]);
  return { version: 2, objects: [], locks: Object.fromEntries([...expansions, ...dressings, ...others]), lighting: society.lighting, beasts: [] };
}

function visitOf(player) {
  return visits.get(player.id) ?? null;
}

function inside(society) {
  return [...visits.values()].filter((visit) => visit.society.id === society.id && visit.isInside && isConnected(visit.player));
}

function membersInside(society) {
  return inside(society).filter(({ characterId }) => society.members.has(characterId));
}

function isInside(player, societyId) {
  const visit = visitOf(player);
  return Boolean(visit?.isInside) && visit.society.id === societyId;
}

function isInRoom(player) {
  return visitOf(player)?.isInside === true;
}

function prepare(society) {
  if (Sanctuary.ids().includes(society.roomKey)) return;
  if (Sanctuary.load(society.roomKey, layoutOf(society)) === false) refuse("room.closed");
}

function enter(player, characterId, society, role = "member") {
  if (visits.has(player.id)) refuse("room.already");
  if (!Travel.isOutside(player)) refuse("room.closed");
  prepare(society);
  const visit = { player, characterId, society, role, isInside: false, isLeaving: false };
  visits.set(player.id, visit);
  if (!Sanctuary.enter(player, society.roomKey)) {
    visits.delete(player.id);
    refuse("room.closed");
  }
  setTimeout(() => {
    if (visits.get(player.id) !== visit || visit.isInside) return;
    visits.delete(player.id);
    late.set(player.id, visit);
  }, ENTER_TIMEOUT_MS);
}

function mayStay({ player, characterId, society, role }) {
  if (!Store.get(society.id) || !plays(player, characterId)) return false;
  return role !== "member" || society.members.has(characterId);
}

function showExit(visit) {
  const place = locate(visit.player);
  if (place) send(visit.player, "exit", { place: { x: place.x, y: place.y, z: place.z }, label: Locale.text("room.leaveLabel") });
}

function visitFor(player, society) {
  const characterId = Characters.active(player)?.id ?? 0;
  return { player, characterId, society, role: society.members.has(characterId) ? "member" : "guest", isLeaving: false };
}

function arrive(visit) {
  if (visits.get(visit.player.id) !== visit) return;
  showExit(visit);
  if (!mayStay(visit) && !visit.isLeaving) sendOut(visit, "room.sentOut");
}

function settleIn(visit) {
  const { player, society } = visit;
  late.delete(player.id);
  strays.delete(player.id);
  visit.isInside = true;
  visits.set(player.id, visit);
  player.setVirtualWorld(WORLD_BASE + society.id);
  setTimeout(safe(() => arrive(visit)), ARRIVE_MS);
  watchGuests(society);
}

function knownVisit(player, roomKey) {
  return [visits, late, strays].map((list) => list.get(player.id)).find((visit) => visit?.society.roomKey === roomKey);
}

function onEntered(player, roomKey) {
  const known = knownVisit(player, roomKey);
  const society = known?.society ?? Store.byRoom(roomKey);
  if (society) settleIn(known ?? visitFor(player, society));
}

async function leave(player) {
  const visit = visitOf(player);
  if (!visit?.isInside) return;
  if (visit.isLeaving) return;
  visit.isLeaving = true;
  try {
    await Travel.bring(player, visit.characterId ? visit.society.entrance : null);
  } finally {
    visit.isLeaving = false;
  }
}

function sendOut(visit, key) {
  inform(visit.player, Locale.text(key), "warning");
  return leave(visit.player).catch(report);
}

function evict(society, characterId) {
  for (const visit of inside(society)) if (characterId === undefined || visit.characterId === characterId) sendOut(visit, "room.sentOut");
}

function sendGuestsOut(society) {
  guestTimers.delete(society.id);
  if (membersInside(society).length) return;
  for (const visit of inside(society)) if (visit.role === "guest") sendOut(visit, "room.guestsOut");
}

function watchGuests(society) {
  if (guestTimers.has(society.id) || membersInside(society).length || !inside(society).some(({ role }) => role === "guest")) return;
  guestTimers.set(society.id, setTimeout(safe(() => sendGuestsOut(society)), room.guestMs));
}

function tidy(society) {
  if ([...visits.values()].some((visit) => visit.society.id === society.id)) return;
  if (Sanctuary.ids().includes(society.roomKey)) Sanctuary.unload(society.roomKey);
}

function onExited(player, roomKey) {
  const visit = visitOf(player);
  if (!visit?.isInside || visit.society.roomKey !== roomKey) return;
  visits.delete(player.id);
  if (!visit.isLeaving && visit.characterId) strays.set(player.id, visit);
  setTimeout(safe(() => tidy(visit.society)), UNLOAD_MS);
  watchGuests(visit.society);
  if (!isConnected(player)) return;
  send(player, "exit", { place: null });
  player.setVirtualWorld(0);
}

async function onLoaded(player) {
  const stray = strays.get(player.id);
  if (!stray) return;
  strays.delete(player.id);
  if (!plays(player, stray.characterId)) return;
  const { society } = stray;
  const here = locate(player);
  if (!society.entrance || !here || !Travel.isOutside(player)) return;
  if (Math.hypot(here.x - CASTLE_DOOR.x, here.y - CASTLE_DOOR.y, here.z - CASTLE_DOOR.z) <= DOOR_REACH) await Travel.bring(player, society.entrance);
}

function relight(society) {
  if (Sanctuary.ids().includes(society.roomKey)) Sanctuary.load(society.roomKey, layoutOf(society));
}

function dropCharacter(player) {
  strays.delete(player.id);
  for (const visit of [visits.get(player.id), late.get(player.id)]) if (visit) visit.characterId = 0;
  const visit = visitOf(player);
  if (visit) watchGuests(visit.society);
}

function meetCharacter(player, character) {
  const visit = visitOf(player);
  if (!visit || visit.characterId) return;
  if (visit.society.members.has(character.id)) Object.assign(visit, { characterId: character.id, role: "member" });
  if (visit.isInside) setTimeout(safe(() => arrive(visit)), ARRIVE_MS);
}

function forget(player) {
  visits.delete(player.id);
  late.delete(player.id);
  strays.delete(player.id);
}

function onHit({ attacker, victim }) {
  return visits.get(attacker)?.isInside && visits.get(victim)?.isInside ? false : undefined;
}

function takeOver() {
  for (const society of Store.all()) {
    if (!Sanctuary.ids().includes(society.roomKey)) continue;
    for (const player of Sanctuary.occupants(society.roomKey)) settleIn(visitFor(player, society));
    tidy(society);
  }
}

function setUp() {
  Events.on("playerSanctuaryEntered", safe(onEntered));
  Events.on("playerSanctuaryExited", safe(onExited));
  Events.on("loadingFinished", safe(onLoaded));
  if (room.isPeaceful) Core.when(RESOURCE, ["pvp"], () => Pvp.registerRule({ id: "society-room", module: RESOURCE, priority: RULE_PRIORITY, decide: onHit }));
  takeOver();
}

module.exports = { setUp, enter, leave, evict, isInside, isInRoom, membersInside, relight, dropCharacter, meetCharacter, forget };
