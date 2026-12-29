// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { RESOURCE, rules, spots: settings } = require("./config.js");
const { Locale, logError, refuse, attempt } = require("./base.js");
const Place = require("./place.js");

const Db = Core.service("db");
const World = Core.service("world");

const SHOP = "shop";
const DETENTION = "detention";
const QUIET = "quiet";
const KINDS = [SHOP, DETENTION, QUIET];
const LEEWAY = 2;

const spots = new Map();
const removers = new Map();
let onUse = () => {};

function markerId(id) {
  return `pranks:${id}`;
}

function readRow(row) {
  return { id: Number(row.id), kind: String(row.kind), place: { area: String(row.area_id), x: Number(row.x), y: Number(row.y), z: Number(row.z), yaw: Number(row.yaw) } };
}

function openUp({ id, kind, place }) {
  if (kind === QUIET) return;
  const name = Locale.text(`spots.${kind}.name`);
  const remove = World.registerSpot({
    id: `pranks:${id}`,
    module: RESOURCE,
    name,
    text: Locale.text(`spots.${kind}.text`),
    place,
    radius: settings.reach,
    run: (player) => onUse(player, kind),
  });
  removers.set(id, remove);
  if (settings.hasMarkers) World.setMarker({ id: markerId(id), module: RESOURCE, name, place }).catch(logError);
}

function shutDown(id) {
  const remove = removers.get(id);
  removers.delete(id);
  if (!remove) return;
  attempt(remove);
  if (settings.hasMarkers) attempt(() => World.removeMarker(markerId(id), RESOURCE));
}

async function load(use) {
  onUse = use;
  const rows = await Db.query("SELECT id, kind, area_id, x, y, z, yaw FROM rw_pranks_spot ORDER BY id");
  for (const spot of rows.map(readRow).filter(({ kind }) => KINDS.includes(kind))) {
    spots.set(spot.id, spot);
    attempt(() => openUp(spot));
  }
}

function gapTo(here, { place }) {
  if (!here || place.area.toLowerCase() !== here.area) return Infinity;
  return Math.hypot(here.x - place.x, here.y - place.y, here.z - place.z);
}

function isWithin(here, kind, radius) {
  return [...spots.values()].some((spot) => spot.kind === kind && gapTo(here, spot) <= radius);
}

async function add(player, kind) {
  if (!KINDS.includes(kind)) refuse("failed");
  if (spots.size >= settings.limit) refuse("staff.tooMany", { max: settings.limit });
  const here = Place.locate(player);
  if (!here?.map) refuse("staff.noArea");
  const place = { area: here.map, x: here.x, y: here.y, z: here.z, yaw: here.yaw };
  const row = await Db.query("INSERT INTO rw_pranks_spot (kind, area_id, x, y, z, yaw) VALUES (?, ?, ?, ?, ?, ?)", [kind, place.area, place.x, place.y, place.z, place.yaw]);
  const spot = { id: Number(row.insertId), kind, place };
  spots.set(spot.id, spot);
  openUp(spot);
  console.info(`[${RESOURCE}] Spot ${spot.id} (${kind}) set by account ${player.accountId} in ${place.area}`);
}

async function remove(player, id) {
  if (!spots.has(id)) refuse("staff.unknown");
  await Db.query("DELETE FROM rw_pranks_spot WHERE id = ?", [id]);
  spots.delete(id);
  shutDown(id);
  console.info(`[${RESOURCE}] Spot ${id} removed by account ${player.accountId}`);
}

function all(kind) {
  return [...spots.values()].filter((spot) => spot.kind === kind);
}

function list(here) {
  return [...spots.values()].map((spot) => {
    const gap = gapTo(here, spot);
    return { id: spot.id, kind: spot.kind, area: spot.place.area, metres: Number.isFinite(gap) ? Math.round(gap / 100) : null };
  });
}

module.exports = {
  SHOP,
  DETENTION,
  QUIET,
  load,
  add,
  remove,
  list,
  all,
  isAt: (player, kind) => isWithin(Place.locate(player), kind, settings.reach * LEEWAY),
  isQuiet: (here) => isWithin(here, QUIET, rules.quiet),
  has: (kind) => [...spots.values()].some((spot) => spot.kind === kind),
  cleanUp: () => [...removers.keys()].forEach(shutDown),
};
