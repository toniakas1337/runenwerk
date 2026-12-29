// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { RESOURCE } = require("./config.js");
const { Locale, Refusal, refuse } = require("./base.js");
const { removeBoard } = require("./actions.js");
const Boards = require("./boards.js");
const Review = require("./review.js");
const Windows = require("./windows.js");

async function settle(player, run) {
  try {
    return { text: await run(Windows.whoIs(player) ?? refuse("noCharacter")) };
  } catch (err) {
    if (err instanceof Refusal) return { error: err.message };
    throw err;
  }
}

async function mayBuild(player) {
  return (await Review.rights(player)).canBuild;
}

async function mayManage(player) {
  const { canRead, canBuild } = await Review.rights(player);
  return canRead || canBuild;
}

function list() {
  return Boards.all().map(({ id, title, hasModel, place }) => ({ id, name: title, note: hasModel ? "" : Locale.text("setup.board.bare"), place }));
}

function fields() {
  return [
    { id: "title", kind: "text", label: Locale.text("setup.board.label"), value: "", max: Boards.titleMax },
    { id: "hasModel", kind: "switch", label: Locale.text("setup.board.model"), value: true },
  ];
}

function register({ open }) {
  Core.registerPlace(RESOURCE, {
    id: "board",
    order: 130,
    group: Locale.text("setup.title"),
    name: Locale.text("setup.board.name"),
    about: Locale.text("setup.board.about"),
    may: mayBuild,
    list,
    missing: () => (Boards.all().length ? [] : [Locale.text("setup.board.missing")]),
    fields,
    set: (player, { title, hasModel }) => settle(player, (who) => Boards.create(who, player, { title, hasModel })),
    remove: (player, id) => settle(player, (who) => removeBoard(player, who, { id })),
    open,
  });
  Core.registerDesk(RESOURCE, {
    id: "rumors",
    order: 230,
    group: Locale.text("setup.desk.group"),
    name: Locale.text("setup.desk.name"),
    about: Locale.text("setup.desk.about"),
    may: mayManage,
    open,
  });
}

module.exports = { register };
