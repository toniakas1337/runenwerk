// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { RESOURCE } = require("./config.js");
const { Locale, Refusal } = require("./base.js");
const Shops = require("./shops.js");
const Staff = require("./staff.js");

const TITLE_MAX = 32;

async function settle(run) {
  try {
    return { text: await run() };
  } catch (err) {
    if (err instanceof Refusal) return { error: err.message };
    throw err;
  }
}

async function mayManage(player) {
  return (await Staff.may(player, "shops")) || (await Staff.may(player, "names"));
}

function register({ remove, open }) {
  Core.registerPlace(RESOURCE, {
    id: "shop",
    order: 90,
    group: Locale.text("setup.title"),
    name: Locale.text("setup.name"),
    about: Locale.text("setup.about"),
    may: (player) => Staff.may(player, "shops"),
    list: () => Shops.all().map(({ id, title, place }) => ({ id, name: title, place })),
    missing: () => (Shops.all().length ? [] : [Locale.text("setup.missing")]),
    fields: () => [{ id: "title", kind: "text", label: Locale.text("setup.label"), value: "", max: TITLE_MAX }],
    set: (player, values) => settle(() => Staff.createShop(player, null, values)),
    remove: (player, id) => settle(() => remove(player, { id })),
    open,
  });
  Core.registerDesk(RESOURCE, {
    id: "pets",
    order: 90,
    group: Locale.text("setup.desk.group"),
    name: Locale.text("setup.desk.name"),
    about: Locale.text("setup.desk.about"),
    may: mayManage,
    open,
  });
}

module.exports = { register };
