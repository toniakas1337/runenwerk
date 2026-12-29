// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { RESOURCE } = require("./defaults.js");
const Tables = require("./tables.js");

const Locale = Core.locale(RESOURCE);

function answer({ text, error, values }) {
  return error ? { error: Locale.text(error, values) } : { text: Locale.text(text, values) };
}

function register({ open }) {
  for (const kind of [Tables.HALL, Tables.INN]) {
    Core.registerPlace(RESOURCE, {
      id: `table-${kind}`,
      order: 40,
      group: Locale.text("setup.title"),
      name: Locale.text(`setup.${kind}.name`),
      about: Locale.text(`setup.${kind}.about`),
      may: Tables.canManage,
      list: () => Tables.all(kind).map(({ name, place }) => ({ id: name, name, place })),
      missing: () => (Tables.count(kind) ? [] : [Locale.text(`setup.${kind}.missing`)]),
      fields: () => [{ id: "name", kind: "text", label: Locale.text("setup.label"), hint: Locale.text("setup.hint"), value: "", max: 24 }],
      set: async (player, { name }) => answer(await Tables.set(player, kind, name)),
      remove: async (player, name) => answer(await Tables.remove(player, name)),
    });
  }
  Core.registerDesk(RESOURCE, {
    id: "tables",
    order: 40,
    group: Locale.text("setup.desk.group"),
    name: Locale.text("setup.desk.name"),
    about: Locale.text("setup.desk.about"),
    may: Tables.canManage,
    open,
  });
}

module.exports = { register };
