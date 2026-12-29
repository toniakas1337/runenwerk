// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { keys } = require("./config.js");
const { locate, distance } = require("./base.js");

const Characters = Core.service("characters");

const PEOPLE_MAX = 12;

function gap(a, b) {
  return a?.world === b?.world ? distance(a, b) : Infinity;
}

function people(player, characterId) {
  const here = locate(player);
  return Characters.sessions()
    .filter(({ character, player: other }) => character && character.id !== characterId && other.isVisible?.() !== false)
    .map((session) => ({ player: session.player, character: session.character, far: gap(here, locate(session.player)) }))
    .filter(({ far }) => far <= keys.distance)
    .sort((a, b) => a.far - b.far)
    .slice(0, PEOPLE_MAX);
}

module.exports = { people };
