// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { RESOURCE, hasChronicle } = require("./config.js");
const { report } = require("./base.js");

const Chronicle = Core.service("chronicle", ["add"]);

function note(characterId, key) {
  if (!hasChronicle || !Core.has("chronicle")) return;
  Chronicle.add(characterId, { module: RESOURCE, kind: "rumor", key: `chronicle.${key}`, mark: key, visibility: "private" }).catch(report);
}

module.exports = { note };
