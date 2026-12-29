// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { RESOURCE } = require("./config.js");
const Known = require("./known.js");
const Places = require("./places.js");

function list(player, character) {
  return Places.all()
    .filter((place) => place.kind === Places.STOP || Known.knows(character.id, place))
    .map(({ id, title, spot }) => ({ id, name: title, place: spot }));
}

function register() {
  Core.registerSight(RESOURCE, { id: "travel", kind: "travel", list });
}

module.exports = { register };
