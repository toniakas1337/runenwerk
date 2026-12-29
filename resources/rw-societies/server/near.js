// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { locate, distance } = require("./base.js");

const Characters = Core.service("characters");

const SHOWN = 12;

function around(player, characterId, reach) {
  const here = locate(player);
  return Characters.sessions()
    .filter(({ character }) => character && character.id !== characterId)
    .map((session) => ({ player: session.player, character: session.character, far: distance(here, locate(session.player)) }))
    .filter(({ far }) => far <= reach)
    .sort((a, b) => a.far - b.far)
    .slice(0, SHOWN);
}

function names(player, characterId, reach) {
  return around(player, characterId, reach).map(({ character }) => ({ id: character.id, name: character.name }));
}

function find(player, characterId, reach, wantedId) {
  const hit = around(player, characterId, reach).find(({ character }) => character.id === wantedId);
  return hit ? { player: hit.player, characterId: hit.character.id, name: hit.character.name } : null;
}

function isNear(player, other, reach) {
  return distance(locate(player), locate(other)) <= reach;
}

module.exports = { around, names, find, isNear };
