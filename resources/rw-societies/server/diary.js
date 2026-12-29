// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { RESOURCE } = require("./config.js");
const { report } = require("./base.js");

const Chronicle = Core.service("chronicle", ["add"]);

function write(characterId, what, name) {
  if (!Core.has("chronicle")) return;
  Promise.resolve()
    .then(() => Chronicle.add(characterId, { module: RESOURCE, kind: "society", key: `chronicle.${what}`, values: { name }, visibility: "private" }))
    .catch(report);
}

module.exports = { write };
