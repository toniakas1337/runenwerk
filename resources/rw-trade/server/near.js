// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { hand } = require("./config.js");
const { locate, distance } = require("./base.js");

const Characters = Core.service("characters");

const PEOPLE_MAX = 6;

function isNear(player, other) {
  return distance(locate(player), locate(other)) <= hand.distance;
}

function around(player, characterId) {
  const here = locate(player);
  return Characters.sessions()
    .filter(({ character }) => character && character.id !== characterId)
    .map((session) => ({ character: session.character, far: distance(here, locate(session.player)) }))
    .filter(({ far }) => far <= hand.distance)
    .sort((a, b) => a.far - b.far)
    .slice(0, PEOPLE_MAX)
    .map(({ character }) => ({ id: character.id, name: character.name }));
}

module.exports = { isNear, around };
