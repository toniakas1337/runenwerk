// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { RESOURCE } = require("./config.js");
const Store = require("./store.js");

function of(characterId) {
  return Store.of(characterId).map(({ id, name }) => ({ id, name }));
}

function entrances(player, character) {
  return Store.of(character.id)
    .filter(({ entrance }) => entrance !== null)
    .map(({ id, name, entrance }) => ({ id, name, place: entrance }));
}

function register() {
  Core.provide(RESOURCE, "societies", { of });
  Core.registerSight(RESOURCE, { id: "entrance", kind: "society", list: entrances });
}

module.exports = { register };
