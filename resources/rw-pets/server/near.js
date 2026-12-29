// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { near, gift } = require("./config.js");
const { locate, distance } = require("./base.js");
const Company = require("./company.js");
const Kinds = require("./kinds.js");
const Pets = require("./pets.js");

const Characters = Core.service("characters");

const PEOPLE_MAX = 5;
const ANIMALS_MAX = 6;

function around(player, characterId, reach) {
  const here = locate(player);
  return Characters.sessions()
    .filter((session) => session.character && session.character.id !== characterId && session.player.isVisible?.() !== false)
    .map((session) => ({ player: session.player, character: session.character, gap: distance(here, locate(session.player)) }))
    .filter(({ gap }) => gap <= reach)
    .sort((a, b) => a.gap - b.gap);
}

function people(player, characterId) {
  return around(player, characterId, gift.distance).slice(0, PEOPLE_MAX).map(({ character }) => character);
}

function animals(player, characterId) {
  return around(player, characterId, near)
    .filter(({ character }) => Company.isShown(character.id))
    .slice(0, ANIMALS_MAX)
    .map(({ character }) => {
      const pet = Pets.of(character.id);
      return { name: pet.name, kind: Kinds.get(pet.kind).name, owner: character.name };
    });
}

function isNear(player, other) {
  return distance(locate(player), locate(other)) <= gift.distance;
}

module.exports = { around, people, animals, isNear };
