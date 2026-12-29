// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { RESOURCE } = require("./base.js");
const { Refusal } = require("./validate.js");

const Db = Core.service("db");
const World = Core.service("world");
const Locale = Core.locale(RESOURCE);

const RADIUS_CM = 300;
const NEAR_CM = 600;
const PLACES_MAX = 40;
const NAME = /^[\p{L}\p{N}][\p{L}\p{N} .'-]{0,23}$/u;
const KINDS = ["studyDesk", "examDesk"];

const places = new Map();
let unregisters = [];
let onUse = () => {};

async function load() {
  const rows = await Db.query("SELECT name, kind, area_id, x, y, z, yaw FROM rw_school_place ORDER BY name");
  places.clear();
  for (const row of rows.filter((entry) => KINDS.includes(entry.kind))) {
    places.set(String(row.name), {
      kind: String(row.kind),
      x: Number(row.x),
      y: Number(row.y),
      z: Number(row.z),
      area: String(row.area_id),
      yaw: Number(row.yaw),
    });
  }
}

function register(name, place) {
  return World.registerSpot({
    id: `schooldesk:${name}`,
    module: RESOURCE,
    name: Locale.text(`spots.${place.kind}.name`),
    text: Locale.text(`spots.${place.kind}.text`),
    place: { x: place.x, y: place.y, z: place.z, area: place.area, yaw: place.yaw },
    radius: RADIUS_CM,
    run: (player) => onUse(player, place.kind),
  });
}

function placeAll() {
  for (const unregister of unregisters) unregister();
  unregisters = [...places].map(([name, place]) => register(name, place));
}

function setUp(run) {
  onUse = run;
  placeAll();
}

function isAt(player, kind) {
  const here = player.position;
  const area = player.location()?.areaId;
  if (!here || !area) return false;
  return [...places.values()].some(
    (place) => place.kind === kind && place.area === area && Math.hypot(here.x - place.x, here.y - place.y, here.z - place.z) <= NEAR_CM,
  );
}

function fold(name) {
  return name.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/ß/g, "ss");
}

function tidy(given) {
  return typeof given === "string" ? given.trim().replace(/\s+/g, " ") : "";
}

function findName(name) {
  const folded = fold(name);
  return [...places.keys()].find((known) => fold(known) === folded);
}

async function forget(name) {
  await Db.query("DELETE FROM rw_school_place WHERE name = ?", [name]);
  places.delete(name);
}

async function set(player, kind, given) {
  const name = tidy(given);
  if (!KINDS.includes(kind)) throw new Refusal(Locale.text("places.unknownKind"));
  if (!NAME.test(name)) throw new Refusal(Locale.text("places.invalidName"));
  const known = findName(name);
  if (!known && places.size >= PLACES_MAX) throw new Refusal(Locale.text("places.tooMany", { max: PLACES_MAX }));
  const here = player.position;
  const location = player.location();
  if (!here || !location?.areaId) throw new Refusal(Locale.text("places.areaUnknown"));

  const place = { kind, x: here.x, y: here.y, z: here.z, area: location.areaId, yaw: Number.isFinite(location.yaw) ? location.yaw : 0 };
  if (known && known !== name) await forget(known);
  await Db.query(
    `INSERT INTO rw_school_place (name, kind, area_id, x, y, z, yaw) VALUES (?, ?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE kind = VALUES(kind), area_id = VALUES(area_id), x = VALUES(x), y = VALUES(y), z = VALUES(z), yaw = VALUES(yaw)`,
    [name, kind, place.area, place.x, place.y, place.z, place.yaw],
  );
  places.set(name, place);
  placeAll();
  return Locale.text(`places.set.${kind}`, { name });
}

async function remove(given) {
  const name = findName(tidy(given));
  if (!name) throw new Refusal(Locale.text("places.unknownDesk"));
  await forget(name);
  placeAll();
  return Locale.text("places.removed", { name });
}

function list() {
  return [...places].map(([name, place]) => ({ name, kind: place.kind, area: place.area }));
}

function all(kind) {
  return [...places].filter(([, place]) => place.kind === kind).map(([name, place]) => ({ name, place }));
}

module.exports = { load, setUp, isAt, set, remove, list, all };
