// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { RESOURCE, HOUSES, allowed } = require("./config.js");
const { Locale } = require("./base.js");
const Place = require("./place.js");
const Spots = require("./spots.js");

const Permissions = Core.service("permissions", ["can"]);

const PERMISSION = "world";
const EVERYONE = "everyone";
const RADIUS_M = 10;
const CM_PER_METRE = 100;

async function may(player) {
  return Core.has("permissions") && (await Permissions.can(player, PERMISSION)) === true;
}

function houseName(house) {
  return house ? Locale.text(`page.houses.${house}`) : Locale.text("setup.everyone");
}

function noteOf({ house, radius }) {
  return Locale.text("setup.note", { who: houseName(house), metres: Math.round(radius / CM_PER_METRE) });
}

function describe({ x, y, z, area, yaw, ...spot }) {
  return { note: noteOf(spot), place: { x, y, z, area, yaw: yaw ?? 0 } };
}

function list() {
  const fixed = allowed.spots.map((spot, index) => ({ id: `file-${index}`, name: Locale.text("setup.fromFile", { number: index + 1 }), isFixed: true, ...describe(spot) }));
  return [...Spots.own().map((spot) => ({ id: spot.id, name: spot.title, ...describe(spot) })), ...fixed];
}

function measure(player) {
  const here = Place.locate(player);
  if (!here) return Locale.text("measure.unknown");
  const region = here.region || "?";
  if (!here.isInCastle) return Locale.text("setup.here.outside", { region });
  if (Place.isAllowed(here, "")) return Locale.text("setup.here.open", { region });
  const houses = HOUSES.filter((house) => Place.isAllowed(here, house)).map(houseName);
  return houses.length ? Locale.text("setup.here.houses", { region, houses: houses.join(", ") }) : Locale.text("setup.here.closed", { region });
}

function fields() {
  return [
    { id: "title", kind: "text", label: Locale.text("setup.label"), value: "", max: Spots.TITLE_MAX },
    {
      id: "house",
      kind: "choice",
      label: Locale.text("setup.who"),
      value: EVERYONE,
      options: [{ id: EVERYONE, name: houseName("") }, ...HOUSES.map((house) => ({ id: house, name: houseName(house) }))],
    },
    { id: "radiusM", kind: "number", label: Locale.text("setup.radius"), value: RADIUS_M, min: 1, max: Spots.RADIUS_MAX },
  ];
}

async function set(player, values) {
  const order = { ...values, house: values.house === EVERYONE ? "" : values.house };
  const mistake = Spots.findMistake(order);
  if (mistake) return { error: Locale.text(mistake.key, mistake.values) };
  const here = Place.locate(player);
  if (!here?.area) return { error: Locale.text("measure.unknown") };
  await Spots.add(player, here, order);
  return { text: Locale.text("setup.saved", { title: order.title, who: houseName(order.house) }) };
}

async function remove(player, id) {
  const spot = await Spots.remove(player, id);
  return spot ? { text: Locale.text("setup.removed", { title: spot.title }) } : { error: Locale.text("setup.gone") };
}

function register() {
  Core.registerPlace(RESOURCE, {
    id: "allowed-spot",
    order: 120,
    group: Locale.text("setup.title"),
    name: Locale.text("setup.name"),
    about: Locale.text("setup.about"),
    may,
    list,
    here: measure,
    fields,
    set,
    remove,
  });
}

module.exports = { register };
