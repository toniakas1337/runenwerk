// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { RESOURCE } = require("./defaults.js");
const Wing = require("./wing.js");

const Locale = Core.locale(RESOURCE);

function register() {
  const name = Locale.text("setup.wing.name");
  Core.registerPlace(RESOURCE, {
    id: "hospital-wing",
    order: 30,
    group: Locale.text("setup.title"),
    name,
    about: Locale.text("setup.wing.about"),
    isSingle: true,
    may: Wing.mayManage,
    list: () => (Wing.exists() ? [{ id: "hospital-wing", name, place: Wing.place() }] : []),
    missing: () => (Wing.exists() ? [] : [Locale.text("setup.wing.missing")]),
    set: (player) => Wing.set(player),
    remove: (player) => Wing.remove(player),
  });
}

module.exports = { register };
