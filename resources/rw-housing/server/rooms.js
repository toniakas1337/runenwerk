// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { RESOURCE, limits, door } = require("./config.js");
const { Locale, refuse, readTitle, locate, distance } = require("./base.js");

const Db = Core.service("db");

const rooms = new Map();

function readRow(row) {
  const area = String(row.area_id);
  return {
    id: Number(row.id),
    title: String(row.title),
    place: { x: Number(row.x), y: Number(row.y), z: Number(row.z), area, yaw: Number(row.yaw) },
    chest: row.chest_x === null ? null : { x: Number(row.chest_x), y: Number(row.chest_y), z: Number(row.chest_z), area, yaw: 0 },
  };
}

async function load() {
  const rows = await Db.query("SELECT id, title, area_id, x, y, z, yaw, chest_x, chest_y, chest_z FROM rw_housing_room ORDER BY id");
  for (const room of rows.map(readRow)) rooms.set(room.id, room);
}

function demand(id) {
  return rooms.get(id) ?? refuse("staff.roomGone");
}

function stand(player) {
  const { world, ...place } = locate(player) ?? refuse("staff.noArea");
  return place;
}

async function create(player, { title: wanted }) {
  const title = readTitle(wanted);
  if (rooms.size >= limits.rooms) refuse("staff.tooManyRooms", { max: limits.rooms });
  const place = stand(player);
  const row = await Db.query("INSERT INTO rw_housing_room (title, area_id, x, y, z, yaw) VALUES (?, ?, ?, ?, ?, ?)", [title, place.area, place.x, place.y, place.z, place.yaw]);
  const room = { id: Number(row.insertId), title, place, chest: null };
  rooms.set(room.id, room);
  console.info(`[${RESOURCE}] Room ${room.id} "${title}" set by account ${player.accountId} in ${place.area}`);
  return Locale.text("staff.roomSaved", { title });
}

async function moveEntry(player, { id }) {
  const room = demand(id);
  const place = stand(player);
  if (room.chest && distance(place, room.chest) > door.leave) refuse("staff.tooFar");
  await Db.query("UPDATE rw_housing_room SET area_id = ?, x = ?, y = ?, z = ?, yaw = ? WHERE id = ?", [place.area, place.x, place.y, place.z, place.yaw, id]);
  rooms.set(id, { ...room, place });
  console.info(`[${RESOURCE}] Room ${id} "${room.title}" moved by account ${player.accountId}`);
  return Locale.text("staff.entryMoved", { title: room.title });
}

async function placeChest(player, { id }) {
  const room = demand(id);
  const chest = stand(player);
  if (distance(chest, room.place) > door.leave) refuse("staff.tooFar");
  await Db.query("UPDATE rw_housing_room SET chest_x = ?, chest_y = ?, chest_z = ? WHERE id = ?", [chest.x, chest.y, chest.z, id]);
  rooms.set(id, { ...room, chest });
  console.info(`[${RESOURCE}] Chest of room ${id} "${room.title}" set by account ${player.accountId}`);
  return Locale.text("staff.chestPlaced", { title: room.title });
}

async function remove(player, { id }) {
  const room = demand(id);
  await Db.query("DELETE FROM rw_housing_room WHERE id = ?", [id]);
  rooms.delete(id);
  console.info(`[${RESOURCE}] Room ${id} "${room.title}" removed by account ${player.accountId}`);
  return Locale.text("staff.roomRemoved", { title: room.title });
}

module.exports = { load, demand, stand, all: () => [...rooms.values()], create, moveEntry, placeChest, remove };
