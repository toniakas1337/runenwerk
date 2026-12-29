// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const HmpCore = Imports.get("hmp-core");

function get(characterId, key) {
  return HmpCore.metadata.getCharacter(characterId, key);
}

async function set(characterId, key, value) {
  await HmpCore.metadata.setCharacter(characterId, key, value);
}

function remove(characterId, key) {
  return HmpCore.metadata.deleteCharacter(characterId, key);
}

module.exports = { get, set, delete: remove };
