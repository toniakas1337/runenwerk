// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { RESOURCE, limits, kinds, rent: rentSettings, door } = require("./config.js");
const { Locale, report, refuse, readTitle, locate, isSameArea, distance } = require("./base.js");
const Rooms = require("./rooms.js");

const Db = Core.service("db");
const World = Core.service("world");

const WORLDS = 400000;
const STEP_ASIDE = 2;

const lodgings = new Map();
const spots = new Map();
let onUse = () => {};

function readRow(row) {
  return {
    id: Number(row.id),
    roomId: Number(row.room_id),
    title: String(row.title),
    kind: kinds.get(String(row.kind)) ?? kinds.get("room"),
    rent: Number(row.rent),
    place: { x: Number(row.x), y: Number(row.y), z: Number(row.z), area: String(row.area_id), yaw: Number(row.yaw) },
  };
}

function worldOf(id) {
  return WORLDS + id;
}

function shut(id) {
  spots.get(id)?.();
  spots.delete(id);
}

function open({ id, title, place }) {
  spots.set(id, World.registerSpot({
    id: `housing:door:${id}`,
    module: RESOURCE,
    name: title,
    text: Locale.text("door.spot"),
    place,
    world: 0,
    radius: door.reach,
    run: (player) => onUse(player, "door", id),
  }));
}

function put(lodging) {
  shut(lodging.id);
  lodgings.set(lodging.id, lodging);
  open(lodging);
}

async function setUp(use) {
  onUse = use;
  const rows = await Db.query("SELECT id, room_id, title, kind, rent, area_id, x, y, z, yaw FROM rw_housing_lodging ORDER BY id");
  for (const lodging of rows.map(readRow)) {
    lodgings.set(lodging.id, lodging);
    try {
      open(lodging);
    } catch (err) {
      report(err);
    }
  }
}

function get(id) {
  return lodgings.get(id) ?? null;
}

function demand(id) {
  return get(id) ?? refuse("door.gone");
}

function all() {
  return [...lodgings.values()];
}

function gapTo(player, { place }) {
  const here = locate(player);
  return here?.world === 0 ? distance(here, place) : Infinity;
}

function isAt(player, lodging) {
  return gapTo(player, lodging) <= door.reach * STEP_ASIDE;
}

function isAtAny(player) {
  return all().some((lodging) => isAt(player, lodging));
}

function usesOf(roomId) {
  return all().filter((lodging) => lodging.roomId === roomId).length;
}

function readRent(value) {
  if (!Number.isInteger(value) || value < 0 || value > rentSettings.max) refuse("staff.badRent", { max: rentSettings.max });
  return value;
}

function checkRoom(roomId, place) {
  const room = Rooms.demand(roomId);
  if (!room.chest) refuse("staff.noChest", { title: room.title });
  if (!isSameArea(room.place, place)) refuse("staff.otherArea");
}

async function create(player, { title: wanted, kind: kindId, roomId, rent: wantedRent }) {
  const title = readTitle(wanted);
  const kind = kinds.get(kindId) ?? refuse("staff.badKind");
  const rent = readRent(wantedRent);
  if (lodgings.size >= limits.lodgings) refuse("staff.tooMany", { max: limits.lodgings });
  const place = Rooms.stand(player);
  checkRoom(roomId, place);
  const row = await Db.query("INSERT INTO rw_housing_lodging (room_id, title, kind, rent, area_id, x, y, z, yaw) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)", [
    roomId, title, kind.id, rent, place.area, place.x, place.y, place.z, place.yaw,
  ]);
  const lodging = { id: Number(row.insertId), roomId, title, kind, rent, place };
  put(lodging);
  console.info(`[${RESOURCE}] Lodging ${lodging.id} "${title}" (${kind.id}, ${rent}) set by account ${player.accountId} in ${place.area}`);
  return Locale.text("staff.saved", { title });
}

async function change(player, { id, title: wanted, rent: wantedRent }) {
  const title = readTitle(wanted);
  const rent = readRent(wantedRent);
  demand(id);
  await Db.query("UPDATE rw_housing_lodging SET title = ?, rent = ? WHERE id = ?", [title, rent, id]);
  put({ ...demand(id), title, rent });
  console.info(`[${RESOURCE}] Lodging ${id} is now "${title}" for ${rent}, changed by account ${player.accountId}`);
  return Locale.text("staff.changed", { title });
}

async function moveDoor(player, { id }) {
  const lodging = demand(id);
  const place = Rooms.stand(player);
  checkRoom(lodging.roomId, place);
  await Db.query("UPDATE rw_housing_lodging SET area_id = ?, x = ?, y = ?, z = ?, yaw = ? WHERE id = ?", [place.area, place.x, place.y, place.z, place.yaw, id]);
  put({ ...demand(id), place });
  console.info(`[${RESOURCE}] Door of lodging ${id} "${lodging.title}" moved by account ${player.accountId}`);
  return Locale.text("staff.doorMoved", { title: lodging.title });
}

async function remove(player, { id }) {
  const lodging = demand(id);
  await Db.query("DELETE FROM rw_housing_lodging WHERE id = ?", [id]);
  lodgings.delete(id);
  shut(id);
  console.info(`[${RESOURCE}] Lodging ${id} "${lodging.title}" removed by account ${player.accountId}`);
  return Locale.text("staff.removed", { title: lodging.title });
}

module.exports = { setUp, worldOf, get, demand, all, gapTo, isAt, isAtAny, usesOf, create, change, moveDoor, remove };
