// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { closesMapTravel } = require("./config.js");
const { isConnected, report } = require("./base.js");

const Characters = Core.service("characters");

const closed = new Set();

function close(player) {
  if (!closesMapTravel || closed.has(player.id) || player.getFastTravelEnabled?.() !== true) return;
  player.setFastTravelEnabled(false);
  closed.add(player.id);
}

function forget(player) {
  closed.delete(player.id);
}

function reopen() {
  for (const { player } of Characters.sessions()) {
    if (!closed.has(player.id) || !isConnected(player)) continue;
    try {
      player.setFastTravelEnabled(true);
    } catch (err) {
      report(err);
    }
  }
  closed.clear();
}

module.exports = { close, forget, reopen };
