// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { RESOURCE } = require("./config.js");
const { Locale, Refusal } = require("./base.js");
const Shelves = require("./shelves.js");
const Views = require("./views.js");

const KINDS = ["open", "forbidden"];
const TITLE_MAX = 40;

async function settle(run) {
  try {
    return { text: await run() };
  } catch (err) {
    if (err instanceof Refusal) return { error: err.message };
    throw err;
  }
}

function shelvesOf(kind) {
  return Shelves.all().filter((shelf) => shelf.kind === kind);
}

function missing(kind) {
  const shelves = shelvesOf(kind);
  if (!shelves.length) return [Locale.text(`setup.${kind}.missing`)];
  const empty = shelves.filter(({ books }) => !books.length).map(({ title }) => title);
  return empty.length ? [Locale.text("setup.empty", { titles: empty.join(", ") })] : [];
}

async function mayManage(player) {
  return (await Views.may(player, "shelves")) || (await Views.may(player, "traces"));
}

function register({ remove, open }) {
  for (const kind of KINDS) {
    Core.registerPlace(RESOURCE, {
      id: `shelf-${kind}`,
      order: 110,
      group: Locale.text("setup.title"),
      name: Locale.text(`setup.${kind}.name`),
      about: Locale.text(`setup.${kind}.about`),
      may: (player) => Views.may(player, "shelves"),
      list: () => shelvesOf(kind).map(({ id, title, books, place }) => ({ id, name: title, note: Locale.plural("setup.books", books.length), place })),
      missing: () => missing(kind),
      fields: () => [{ id: "title", kind: "text", label: Locale.text("setup.label"), value: "", max: TITLE_MAX }],
      set: (player, { title }) => settle(() => Shelves.create(player, { title, kind })),
      remove: (player, id) => settle(() => remove(player, { id })),
      open,
    });
  }
  Core.registerDesk(RESOURCE, {
    id: "library",
    order: 55,
    group: Locale.text("setup.desk.group"),
    name: Locale.text("setup.desk.name"),
    about: Locale.text("setup.desk.about"),
    may: mayManage,
    open,
  });
}

module.exports = { register };
