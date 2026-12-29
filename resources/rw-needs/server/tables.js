// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const Db = Core.service("db");
const WorldService = Core.service("world");
const Permissions = Core.service("permissions", ["can"]);
const Config = require("./defaults.js");
const { report, locate, distance } = require("./util.js");

const { RESOURCE } = Config;
const PERMISSION = "world";
const HALL = "hall";
const INN = "inn";
const KINDS = [HALL, INN];
const NAME = /^[\p{L}\p{N}][\p{L}\p{N} .'-]{0,23}$/u;
const SEATED_REACH = 2;

const Locale = Core.locale(RESOURCE);
const tables = new Map();
let removers = [];
let onUse = () => {};

async function load() {
  await Db.query(
    `CREATE TABLE IF NOT EXISTS rw_needs_table (
       name VARCHAR(24) NOT NULL PRIMARY KEY,
       kind VARCHAR(12) NOT NULL,
       area_id VARCHAR(64) NOT NULL,
       x DOUBLE NOT NULL,
       y DOUBLE NOT NULL,
       z DOUBLE NOT NULL,
       yaw DOUBLE NOT NULL DEFAULT 0
     ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
  );
  const rows = await Db.query("SELECT name, kind, area_id, x, y, z, yaw FROM rw_needs_table ORDER BY name");
  tables.clear();
  for (const row of rows) {
    if (!KINDS.includes(row.kind)) continue;
    tables.set(String(row.name), {
      name: String(row.name),
      kind: row.kind,
      place: { x: Number(row.x), y: Number(row.y), z: Number(row.z), area: String(row.area_id), yaw: Number(row.yaw) },
    });
  }
}

function register(table) {
  return WorldService.registerSpot({
    id: `diningtable:${table.name}`,
    module: RESOURCE,
    name: Locale.text(`tables.${table.kind}.name`),
    text: Locale.text(`tables.${table.kind}.text`),
    place: table.place,
    radius: Config.reach,
    run: (player) => onUse(player),
  });
}

function unregisterAll() {
  for (const remove of removers) {
    try {
      remove();
    } catch (err) {
      report(err);
    }
  }
  removers = [];
}

function setUp(run) {
  onUse = run;
  unregisterAll();
  removers = [...tables.values()].map(register);
}

function nearest(player, kind, radius) {
  const here = locate(player);
  if (!here) return null;
  const inReach = [...tables.values()]
    .filter((table) => !kind || table.kind === kind)
    .map((table) => ({ table, far: distance(here, table.place) }))
    .filter((hit) => hit.far <= radius)
    .sort((a, b) => a.far - b.far);
  return inReach[0]?.table ?? null;
}

function at(player) {
  return nearest(player, "", Config.reach * SEATED_REACH);
}

function inHall(player) {
  return Boolean(nearest(player, HALL, Config.hallRadius));
}

async function canManage(player) {
  return Core.has("permissions") && (await Permissions.can(player, PERMISSION)) === true;
}

function freeName(kind) {
  for (let number = 1; number <= Config.tableLimit + 1; number += 1) {
    if (!tables.has(`${kind}-${number}`)) return `${kind}-${number}`;
  }
  return "";
}

function fold(name) {
  return name.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/ß/g, "ss");
}

function tidy(given) {
  return typeof given === "string" ? given.trim().replace(/\s+/g, " ") : "";
}

function findName(name) {
  const folded = fold(name);
  return [...tables.keys()].find((known) => fold(known) === folded);
}

async function set(player, kind, wanted) {
  const here = locate(player);
  if (!KINDS.includes(kind)) return { error: "staff.usage" };
  if (!here || !here.area) return { error: "staff.noArea" };
  const name = tidy(wanted) || freeName(kind);
  if (!NAME.test(name)) return { error: "staff.badName" };
  const known = findName(name);
  if (!known && tables.size >= Config.tableLimit) return { error: "staff.limit", values: { limit: Config.tableLimit } };

  const place = { x: here.x, y: here.y, z: here.z, area: here.area, yaw: here.yaw };
  if (known && known !== name) {
    await Db.query("DELETE FROM rw_needs_table WHERE name = ?", [known]);
    tables.delete(known);
  }
  await Db.query(
    `INSERT INTO rw_needs_table (name, kind, area_id, x, y, z, yaw) VALUES (?, ?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE kind = VALUES(kind), area_id = VALUES(area_id), x = VALUES(x), y = VALUES(y), z = VALUES(z), yaw = VALUES(yaw)`,
    [name, kind, place.area, place.x, place.y, place.z, place.yaw],
  );
  tables.set(name, { name, kind, place });
  setUp(onUse);
  console.info(`[${RESOURCE}] Table ${name} (${kind}) set by account ${player.accountId} in ${place.area}`);
  return { text: "staff.saved", values: { name } };
}

async function remove(player, given) {
  const name = findName(tidy(given));
  if (!name) return { error: "staff.unknown", values: { name: tidy(given) } };
  await Db.query("DELETE FROM rw_needs_table WHERE name = ?", [name]);
  tables.delete(name);
  setUp(onUse);
  console.info(`[${RESOURCE}] Table ${name} removed by account ${player.accountId}`);
  return { text: "staff.removed", values: { name } };
}

function list() {
  return [...tables.values()].map(({ name, kind, place }) => ({ name, kind, area: place.area }));
}

function all(kind) {
  return [...tables.values()].filter((table) => table.kind === kind);
}

function count(kind) {
  return list().filter((table) => table.kind === kind).length;
}

module.exports = { load, setUp, cleanUp: unregisterAll, at, inHall, canManage, set, remove, list, all, count, HALL, INN };
