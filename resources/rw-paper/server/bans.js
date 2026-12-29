// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { refuse } = require("./base.js");
const Log = require("./log.js");

const Rumors = Core.service("rumors", ["suspension"]);

async function of(account) {
  return Core.has("rumors") ? Rumors.suspension(account) : null;
}

async function demandNone(player) {
  if (await of(Log.accountOf(player))) refuse("write.suspended");
}

module.exports = { of, demandNone };
