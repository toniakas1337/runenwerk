// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { RESOURCE } = require("./config.js");
const { Locale } = require("./base.js");
const Lodgings = require("./lodgings.js");
const Rooms = require("./rooms.js");
const Staff = require("./staff.js");
const Tenancies = require("./tenancies.js");

async function mayBuild(player) {
  return (await Staff.rights(player)).canManage;
}

async function mayManage(player) {
  const { canManage, canInspect } = await Staff.rights(player);
  return canManage || canInspect;
}

function list() {
  return Lodgings.all().map(({ id, title, place }) => ({ id, name: title, note: Locale.text(Tenancies.of(id) ? "setup.rented" : "setup.free"), place }));
}

function missing() {
  const bare = Rooms.all().filter(({ chest }) => !chest).map(({ title }) => Locale.text("setup.noChest", { title }));
  if (!Rooms.all().length) return [Locale.text("setup.noRoom")];
  return Lodgings.all().length ? bare : [...bare, Locale.text("setup.noLodging")];
}

function register({ open }) {
  Core.registerPlace(RESOURCE, {
    id: "lodging",
    order: 75,
    group: Locale.text("setup.title"),
    name: Locale.text("setup.name"),
    about: Locale.text("setup.about"),
    may: mayBuild,
    list,
    missing,
    open,
  });
  Core.registerDesk(RESOURCE, {
    id: "lodgings",
    order: 75,
    group: Locale.text("setup.desk.group"),
    name: Locale.text("setup.desk.name"),
    about: Locale.text("setup.desk.about"),
    may: mayManage,
    open,
  });
}

module.exports = { register };
