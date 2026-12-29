// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { RESOURCE, stands: settings } = require("./config.js");
const { Locale, paper, report, refuse } = require("./base.js");
const Log = require("./log.js");
const Near = require("./near.js");
const Team = require("./team.js");
const Words = require("./words.js");

const Db = Core.service("db");
const World = Core.service("world");

const TITLE_MIN = 2;
const TITLE_MAX = 32;

const stands = new Map();
const spots = new Map();
let onUse = () => {};

function markerId(id) {
  return `stand:${id}`;
}

function readRow(row) {
  return {
    id: Number(row.id),
    title: String(row.title),
    place: { x: Number(row.x), y: Number(row.y), z: Number(row.z), area: String(row.area_id), yaw: Number(row.yaw) },
  };
}

function open({ id, title, place }) {
  spots.set(id, World.registerSpot({
    id: `paperstand:${id}`,
    module: RESOURCE,
    name: title,
    text: Locale.text("stands.spot", { name: paper.name }),
    place,
    radius: settings.reach,
    run: (player) => onUse(player),
  }));
  if (settings.hasMarker) World.setMarker({ id: markerId(id), module: RESOURCE, name: title, place }).catch(report);
}

function shut(id) {
  spots.get(id)?.();
  spots.delete(id);
  if (settings.hasMarker) World.removeMarker(markerId(id), RESOURCE);
}

async function setUp(use) {
  onUse = use;
  const rows = await Db.query("SELECT id, title, area_id, x, y, z, yaw FROM rw_paper_stand ORDER BY id");
  for (const stand of rows.map(readRow)) {
    stands.set(stand.id, stand);
    try {
      open(stand);
    } catch (err) {
      report(err);
    }
  }
}

async function create(who, { title: wanted }) {
  await Team.demand(who.player, "stands");
  const title = Words.line(wanted, TITLE_MAX);
  if (title.length < TITLE_MIN || title.length > TITLE_MAX) refuse("stands.badTitle", { min: TITLE_MIN, max: TITLE_MAX });
  if (stands.size >= settings.limit) refuse("stands.tooMany", { max: settings.limit });
  const { world, ...place } = Near.locate(who.player) ?? refuse("stands.noArea");
  if (world !== 0) refuse("stands.noArea");
  const row = await Db.query("INSERT INTO rw_paper_stand (title, area_id, x, y, z, yaw) VALUES (?, ?, ?, ?, ?, ?)", [
    title, place.area, place.x, place.y, place.z, place.yaw,
  ]);
  const stand = { id: Number(row.insertId), title, place };
  stands.set(stand.id, stand);
  open(stand);
  await Log.write(who, "stand-set", { reason: title });
  return { id: stand.id, text: Locale.text("stands.saved", { title }) };
}

async function remove(who, { id }) {
  await Team.demand(who.player, "stands");
  const stand = stands.get(id) ?? refuse("stands.gone");
  await Db.query("DELETE FROM rw_paper_stand WHERE id = ?", [stand.id]);
  stands.delete(stand.id);
  shut(stand.id);
  await Log.write(who, "stand-remove", { reason: stand.title });
  return { id: null, text: Locale.text("stands.removed", { title: stand.title }) };
}

module.exports = { TITLE: { min: TITLE_MIN, max: TITLE_MAX }, setUp, all: () => [...stands.values()], create, remove };
