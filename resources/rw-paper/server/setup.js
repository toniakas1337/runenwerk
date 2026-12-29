// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { RESOURCE } = require("./config.js");
const { Locale, Refusal, refuse } = require("./base.js");
const Stands = require("./stands.js");
const Team = require("./team.js");
const { inTurn } = require("./turns.js");

const Characters = Core.service("characters");

const QUEUE = "office";
const DESKS = [
  { id: "stands", order: 110, right: "stands", word: "manage" },
  { id: "office", order: 200, right: "chief", word: "office" },
  { id: "texts", order: 210, right: "texts", word: "texts" },
];

async function settle(player, run) {
  try {
    const character = Characters.active(player) ?? refuse("noCharacter");
    const { text } = await inTurn(QUEUE, () => run({ player, character }));
    return { text };
  } catch (err) {
    if (err instanceof Refusal) return { error: err.message };
    throw err;
  }
}

function registerStands(open) {
  Core.registerPlace(RESOURCE, {
    id: "stand",
    order: 140,
    group: Locale.text("setup.title"),
    name: Locale.text("setup.stand.name"),
    about: Locale.text("setup.stand.about"),
    may: (player) => Team.can(player, "stands"),
    list: () => Stands.all().map(({ id, title, place }) => ({ id, name: title, place })),
    missing: () => (Stands.all().length ? [] : [Locale.text("setup.stand.missing")]),
    fields: () => [{ id: "title", kind: "text", label: Locale.text("setup.stand.label"), value: "", max: Stands.TITLE.max }],
    set: (player, { title }) => settle(player, (who) => Stands.create(who, { title })),
    remove: (player, id) => settle(player, (who) => Stands.remove(who, { id })),
    open: (player) => open(player, "manage"),
  });
}

function registerDesk({ id, order, right, word }, open) {
  Core.registerDesk(RESOURCE, {
    id,
    order,
    group: Locale.text(`setup.desks.${id}.group`),
    name: Locale.text(`setup.desks.${id}.name`),
    about: Locale.text(`setup.desks.${id}.about`),
    may: (player) => Team.can(player, right),
    open: (player) => open(player, word),
  });
}

function register({ open }) {
  registerStands(open);
  for (const desk of DESKS) registerDesk(desk, open);
  Core.provide(RESOURCE, "paper", {
    roleOf: Team.roleOf,
    appoint: (player, characterId) => settle(player, (who) => Team.appointCharacter(who, characterId)),
    dismiss: (player, characterId) => settle(player, (who) => Team.dismissChief(who, characterId)),
  });
}

module.exports = { register };
