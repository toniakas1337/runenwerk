// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { RESOURCE, ingredients } = require("./config.js");
const { Locale, Refusal } = require("./base.js");
const Places = require("./places.js");
const Views = require("./views.js");

const STATIONS = [Places.CAULDRON, Places.SHELF];

async function settle(run) {
  try {
    return { text: await run() };
  } catch (err) {
    if (err instanceof Refusal) return { error: err.message };
    throw err;
  }
}

function placesOf(kind) {
  return Places.all().filter((place) => place.kind === kind);
}

function patches() {
  return Places.all().filter((place) => ingredients.has(place.kind));
}

function bare() {
  return [...ingredients.keys()].filter((kind) => !placesOf(kind).length);
}

function describe({ name, kind, x, y, z, area, yaw }) {
  return { id: name, name: Places.kindName(kind), note: name, place: { x, y, z, area, yaw } };
}

function registerKind(id, parts) {
  Core.registerPlace(RESOURCE, {
    id,
    order: 60,
    group: Locale.text("setup.title"),
    name: Locale.text(`setup.${id}.name`),
    about: Locale.text(`setup.${id}.about`),
    may: Views.mayManage,
    remove: (player, name) => settle(() => Places.remove(name)),
    ...parts,
  });
}

function register() {
  for (const kind of STATIONS) {
    registerKind(kind, {
      list: () => placesOf(kind).map(describe),
      missing: () => (placesOf(kind).length ? [] : [Locale.text(`setup.${kind}.missing`)]),
      set: (player) => settle(() => Places.set(player, kind)),
    });
  }
  registerKind("patch", {
    list: () => patches().map(describe),
    missing: () => {
      const names = bare().map(Places.kindName);
      return names.length ? [Locale.text("setup.patch.missing", { names: names.join(", ") })] : [];
    },
    fields: () => [{
      id: "ingredient",
      kind: "choice",
      label: Locale.text("setup.patch.label"),
      value: bare()[0] ?? [...ingredients.keys()][0] ?? "",
      options: [...ingredients.keys()].map((kind) => ({ id: kind, name: Places.kindName(kind) })),
    }],
    set: (player, { ingredient }) => settle(() => Places.set(player, ingredient)),
  });
}

module.exports = { register };
