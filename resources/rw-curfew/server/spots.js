// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { RESOURCE, HOUSES, allowed } = require("./config.js");

const Db = Core.service("db");

const CM_PER_METRE = 100;
const SPOTS_MAX = 200;
const RADIUS_MAX = 100;
const TITLE_MIN = 2;
const TITLE_MAX = 40;
const TABLE = `CREATE TABLE IF NOT EXISTS rw_curfew_spot (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  title VARCHAR(40) NOT NULL,
  house VARCHAR(32) NOT NULL DEFAULT '',
  area_id VARCHAR(64) NOT NULL,
  x DOUBLE NOT NULL,
  y DOUBLE NOT NULL,
  z DOUBLE NOT NULL,
  yaw DOUBLE NOT NULL DEFAULT 0,
  radius_m INT UNSIGNED NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`;

const spots = new Map();

function readRow(row) {
  return {
    id: Number(row.id),
    title: String(row.title),
    house: String(row.house),
    area: String(row.area_id).toLowerCase(),
    x: Number(row.x),
    y: Number(row.y),
    z: Number(row.z),
    yaw: Number(row.yaw),
    radius: Number(row.radius_m) * CM_PER_METRE,
  };
}

async function load() {
  await Db.query(TABLE);
  const rows = await Db.query("SELECT id, title, house, area_id, x, y, z, yaw, radius_m FROM rw_curfew_spot ORDER BY id");
  spots.clear();
  for (const spot of rows.map(readRow)) spots.set(spot.id, spot);
}

function findMistake({ title, house, radiusM }) {
  if (typeof title !== "string" || title.length < TITLE_MIN || title.length > TITLE_MAX) return { key: "setup.badTitle", values: { min: TITLE_MIN, max: TITLE_MAX } };
  if (house !== "" && !HOUSES.includes(house)) return { key: "setup.badHouse" };
  if (!Number.isInteger(radiusM) || radiusM < 1 || radiusM > RADIUS_MAX) return { key: "setup.badRadius", values: { max: RADIUS_MAX } };
  return spots.size >= SPOTS_MAX ? { key: "setup.tooMany", values: { max: SPOTS_MAX } } : null;
}

async function add(player, here, { title, house, radiusM }) {
  const row = await Db.query("INSERT INTO rw_curfew_spot (title, house, area_id, x, y, z, yaw, radius_m) VALUES (?, ?, ?, ?, ?, ?, ?, ?)", [
    title, house, here.area, here.x, here.y, here.z, here.yaw, radiusM,
  ]);
  const id = Number(row.insertId);
  spots.set(id, { id, title, house, area: here.area, x: here.x, y: here.y, z: here.z, yaw: here.yaw, radius: radiusM * CM_PER_METRE });
  console.info(`[${RESOURCE}] Spot ${id} "${title}" allowed at night for ${house || "everyone"} within ${radiusM} m, set by account ${player.accountId} in ${here.area}`);
}

async function remove(player, id) {
  const spot = spots.get(id);
  if (!spot) return null;
  await Db.query("DELETE FROM rw_curfew_spot WHERE id = ?", [id]);
  spots.delete(id);
  console.info(`[${RESOURCE}] Spot ${id} "${spot.title}" removed by account ${player.accountId}`);
  return spot;
}

module.exports = {
  RADIUS_MAX,
  TITLE_MAX,
  load,
  findMistake,
  add,
  remove,
  own: () => [...spots.values()],
  all: () => [...allowed.spots, ...spots.values()],
};
