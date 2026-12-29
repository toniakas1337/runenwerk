// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { RESOURCE } = require("./config.js");
const { Locale, Refusal } = require("./base.js");
const Spots = require("./spots.js");
const Window = require("./window.js");

const KINDS = [Spots.SHOP, Spots.DETENTION, Spots.QUIET];

async function settle(run, key) {
  try {
    await run();
    return { text: Locale.text(key) };
  } catch (err) {
    if (err instanceof Refusal) return { error: err.message };
    throw err;
  }
}

function register({ open }) {
  for (const kind of KINDS) {
    const isNeeded = kind !== Spots.QUIET;
    Core.registerPlace(RESOURCE, {
      id: kind,
      order: 100,
      group: Locale.text("setup.title"),
      name: Locale.text(`setup.${kind}.name`),
      about: Locale.text(`setup.${kind}.about`),
      may: Window.isStaff,
      list: () => Spots.all(kind).map(({ id, place }, index) => ({ id, name: Locale.text(`setup.${kind}.entry`, { number: index + 1 }), place })),
      missing: () => (isNeeded && !Spots.has(kind) ? [Locale.text(`setup.${kind}.missing`)] : []),
      set: (player) => settle(() => Spots.add(player, kind), "staff.placed"),
      remove: (player, id) => settle(() => Spots.remove(player, id), "staff.removed"),
      open,
    });
  }
  Core.registerDesk(RESOURCE, {
    id: "pranks",
    order: 100,
    group: Locale.text("setup.desk.group"),
    name: Locale.text("setup.desk.name"),
    about: Locale.text("setup.desk.about"),
    may: Window.isStaff,
    open,
  });
}

module.exports = { register };
