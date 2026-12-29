// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { RESOURCE, CM_PER_METRE, door } = require("./config.js");
const { Locale, report, refuse, isConnected, plays, inform, locate, isSameArea, distance } = require("./base.js");
const Lodgings = require("./lodgings.js");
const Rooms = require("./rooms.js");
const Rules = require("./rules.js");
const Spots = require("./spots.js");
const Tenancies = require("./tenancies.js");

const Db = Core.service("db");

const RESIDENT = "resident";
const GUEST = "guest";
const STAFF = "staff";
const ARRIVED = 0;
const SNAP_CM = 300;
const LANDING_MS = 30000;
const WOKE_CM = 10 * CM_PER_METRE;

const people = new Map();
let onLeft = () => {};

function of(player) {
  return people.get(player.id) ?? null;
}

function within(lodgingId) {
  return [...people.values()].filter((entry) => entry.lodgingId === lodgingId);
}

function forget(entry) {
  if (people.get(entry.player.id) !== entry) return false;
  people.delete(entry.player.id);
  if (!within(entry.lodgingId).length) Spots.clear(entry.lodgingId);
  onLeft(entry);
  return true;
}

function erase({ characterId }) {
  return Db.query("DELETE FROM rw_housing_inside WHERE character_id = ?", [characterId]);
}

function setWorld({ player }, world) {
  if (!isConnected(player)) return;
  try {
    player.setVirtualWorld(world);
  } catch (err) {
    report(err);
  }
}

async function land({ player }, { x, y, z, yaw }) {
  let timer = null;
  const tooLate = new Promise((resolve) => {
    timer = setTimeout(() => resolve({ status: "timeout" }), LANDING_MS);
  });
  try {
    const { status } = await Promise.race([player.teleportAsync(x, y, z, { yaw, snapToGround: true, groundSnapDistance: SNAP_CM }), tooLate]);
    if (status !== ARRIVED) console.warn(`[${RESOURCE}] Player ${player.id} did not get through the door, status ${status}`);
    return status === ARRIVED;
  } catch (err) {
    if (isConnected(player)) report(err);
    return false;
  } finally {
    clearTimeout(timer);
  }
}

function turn(yaw) {
  return yaw > 0 ? yaw - 180 : yaw + 180;
}

function build(player, characterId, lodgingId, { role, door: outside, room }) {
  return { player, characterId, lodgingId, role, door: outside, room, isMoving: false, mustLeave: false, last: null };
}

function arrive(entry, lodging, room) {
  people.set(entry.player.id, entry);
  Spots.show(lodging, room);
}

async function giveUp(entry) {
  if (!forget(entry)) return;
  setWorld(entry, 0);
  await erase(entry);
}

async function enter(player, character, lodging, role) {
  if (of(player)) refuse("inside.already");
  const room = Rooms.demand(lodging.roomId);
  const here = locate(player);
  if (!here || here.world !== 0 || !isSameArea(here, room.place)) refuse(role === STAFF ? "staff.otherAreaVisit" : "door.left");
  if (role !== STAFF && !Lodgings.isAt(player, lodging)) refuse("door.left");
  const entry = { ...build(player, character.id, lodging.id, { role, door: lodging.place, room: room.place }), isMoving: true };
  arrive(entry, lodging, room);
  try {
    await Rules.checkWalk(player, character);
    await Db.query("REPLACE INTO rw_housing_inside (character_id, lodging_id, door, room, last_spot) VALUES (?, ?, ?, ?, NULL)", [
      character.id, lodging.id, JSON.stringify(lodging.place), JSON.stringify(room.place),
    ]);
    setWorld(entry, Lodgings.worldOf(lodging.id));
    if (!(await land(entry, room.place))) refuse("door.stuck");
    if (!plays(player, character.id)) refuse("door.stuck");
  } catch (err) {
    await giveUp(entry);
    throw err;
  }
  entry.isMoving = false;
  if (entry.mustLeave) await leave(entry);
}

async function leave(entry) {
  if (entry.isMoving) return;
  entry.isMoving = true;
  const hasLanded = await land(entry, { ...entry.door, yaw: turn(entry.door.yaw) });
  entry.isMoving = false;
  if (hasLanded) await giveUp(entry);
  else if (!entry.mustLeave) refuse("door.stuck");
}

function turnOut(entries, key, values) {
  for (const entry of entries) {
    if (entry.mustLeave) continue;
    entry.mustLeave = true;
    inform(entry.player, Locale.text(key, values), "warning");
    leave(entry).catch(report);
  }
}

function hasWandered({ player, room }) {
  const here = locate(player);
  return here !== null && distance(here, room) > door.leave;
}

function check(entry) {
  entry.last = locate(entry.player) ?? entry.last;
  if (entry.isMoving) return undefined;
  if (!isConnected(entry.player)) return forget(entry);
  if (entry.player.virtualWorld !== Lodgings.worldOf(entry.lodgingId)) {
    forget(entry);
    return erase(entry);
  }
  if (hasWandered(entry)) return giveUp(entry);
  return entry.mustLeave ? leave(entry) : undefined;
}

function tick() {
  for (const entry of [...people.values()]) Promise.resolve(check(entry)).catch(report);
}

async function note(player) {
  const entry = of(player);
  if (!entry) return;
  const here = locate(player) ?? entry.last;
  const isStillInside = !entry.isMoving && here?.world === Lodgings.worldOf(entry.lodgingId) && distance(here, entry.room) <= door.leave;
  forget(entry);
  setWorld(entry, 0);
  if (isStillInside) await Db.query("UPDATE rw_housing_inside SET last_spot = ? WHERE character_id = ?", [JSON.stringify(here), entry.characterId]);
}

async function wake(player, character) {
  if (of(player)) return;
  const [row] = await Db.query("SELECT lodging_id, door, room, last_spot FROM rw_housing_inside WHERE character_id = ?", [character.id]);
  if (!row || !plays(player, character.id) || of(player)) return;
  const lodgingId = Number(row.lodging_id);
  const room = JSON.parse(row.room);
  const lodging = Lodgings.get(lodgingId);
  const entry = build(player, character.id, lodgingId, { role: RESIDENT, door: JSON.parse(row.door), room });
  const here = locate(player);
  if (!here) return;
  const hasWokenHere = here.world === 0 && distance(here, row.last_spot ? JSON.parse(row.last_spot) : room) <= WOKE_CM;
  if (!hasWokenHere) {
    await erase(entry);
    return;
  }
  setWorld(entry, Lodgings.worldOf(lodgingId));
  if (lodging && Tenancies.access(character.id, lodgingId)) {
    arrive(entry, lodging, Rooms.demand(lodging.roomId));
    return;
  }
  people.set(player.id, entry);
  turnOut([entry], "inside.wokeOutside");
}

function dismiss(lodgingId, characterId) {
  for (const entry of within(lodgingId)) if (entry.characterId === characterId && entry.role === RESIDENT) entry.role = GUEST;
}

function cleanUp() {
  return Promise.all([...people.values()].map(({ player }) => note(player)));
}

module.exports = {
  RESIDENT,
  GUEST,
  STAFF,
  setUp: (run) => (onLeft = run),
  of,
  within,
  enter,
  leave,
  turnOut,
  tick,
  note,
  wake,
  dismiss,
  cleanUp,
};
