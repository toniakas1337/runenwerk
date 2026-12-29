// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { logError } = require("./base.js");

const House = Core.service("house", ["of"]);

async function houseOf(characterId, fallback = null) {
  if (!Core.has("house")) return fallback;
  try {
    return (await House.of(characterId)) ?? null;
  } catch (err) {
    logError(err);
    return fallback;
  }
}

module.exports = { houseOf };
