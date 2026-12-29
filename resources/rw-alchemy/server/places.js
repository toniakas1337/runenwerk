// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { RESOURCE, ingredients } = require("./config.js");
const { Locale, refuse, locate, distance } = require("./base.js");

const Db = Core.service("db");
const World = Core.service("world");

const CAULDRON = "cauldron";
const SHELF = "shelf";
const RADIUS_CM = 250;
const NEAR_CM = 500;
const PLACES_MAX = 300;

const places = new Map();
const spots = new Map();
let onUse = () => {};
let onChange = () => {};

function kinds() {
  return [CAULDRON, SHELF, ...ingredients.keys()];
}

function kindName(kind) {
  return ingredients.get(kind)?.name ?? Locale.text(`places.kinds.${kind}`);
}

async function load() {
  const rows = await Db.query("SELECT name, kind, area_id, x, y, z, yaw FROM rw_alchemy_place ORDER BY kind, name");
  places.clear();
  for (const row of rows) {
    places.set(String(row.name), {
      name: String(row.name),
      kind: String(row.kind),
      area: String(row.area_id),
      x: Number(row.x),
      y: Number(row.y),
      z: Number(row.z),
      yaw: Number(row.yaw),
    });
  }
}

function registerSpot(place, texts, run) {
  return World.registerSpot({
    id: `alchemy:${place.name}`,
    module: RESOURCE,
    name: texts.name,
    text: texts.text,
    place: { x: place.x, y: place.y, z: place.z, area: place.area, yaw: place.yaw },
    radius: RADIUS_CM,
    run,
  });
}

function open(place) {
  if (place.kind !== CAULDRON && place.kind !== SHELF) return;
  const texts = { name: Locale.text(`spots.${place.kind}.name`), text: Locale.text(`spots.${place.kind}.text`) };
  spots.set(place.name, registerSpot(place, texts, (player) => onUse(player, place)));
}

function shut(name) {
  spots.get(name)?.();
  spots.delete(name);
}

function setUp({ use, change }) {
  onUse = use;
  onChange = change;
  for (const place of places.values()) open(place);
}

function freeName(kind) {
  let index = 1;
  while (places.has(`${kind}-${index}`)) index += 1;
  return `${kind}-${index}`;
}

async function set(player, kind) {
  if (!kinds().includes(kind)) refuse("places.unknownKind", { kinds: kinds().join(", ") });
  if (places.size >= PLACES_MAX) refuse("places.tooMany", { max: PLACES_MAX });
  const here = locate(player);
  if (!here) refuse("places.noArea");
  const { world, ...where } = here;
  const place = { name: freeName(kind), kind, ...where };
  places.set(place.name, place);
  try {
    await Db.query("INSERT INTO rw_alchemy_place (name, kind, area_id, x, y, z, yaw) VALUES (?, ?, ?, ?, ?, ?, ?)", [
      place.name, kind, place.area, place.x, place.y, place.z, place.yaw,
    ]);
  } catch (err) {
    places.delete(place.name);
    throw err;
  }
  open(place);
  onChange(place, true);
  return Locale.text("places.saved", { kind: kindName(kind), name: place.name });
}

async function remove(name) {
  const place = places.get(name);
  if (!place) refuse("places.unknown", { name });
  if (place.kind === SHELF) {
    const [row] = await Db.query("SELECT COUNT(*) AS filled FROM rw_alchemy_shelf WHERE place = ? AND owner_id > 0 AND amount > 0", [name]);
    if (Number(row.filled) > 0) refuse("places.shelfFilled");
    await Db.query("DELETE FROM rw_alchemy_shelf WHERE place = ?", [name]);
  }
  await Db.query("DELETE FROM rw_alchemy_place WHERE name = ?", [name]);
  places.delete(name);
  shut(name);
  onChange(place, false);
  return Locale.text("places.removed", { kind: kindName(place.kind), name });
}

function isAt(player, name) {
  const place = places.get(name);
  return Boolean(place) && distance(locate(player), { ...place, world: player.virtualWorld ?? 0 }) <= NEAR_CM;
}

function all() {
  return [...places.values()];
}

function list() {
  return all().map((place) => ({ name: place.name, kind: kindName(place.kind), area: place.area }));
}

module.exports = {
  CAULDRON,
  SHELF,
  kinds,
  kindName,
  load,
  setUp,
  registerSpot,
  set,
  remove,
  isAt,
  has: (name) => places.has(name),
  all,
  list,
};
