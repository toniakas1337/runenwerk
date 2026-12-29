// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { RESOURCE } = require("./config.js");
const { Locale } = require("./base.js");
const Lodgings = require("./lodgings.js");

const World = Core.service("world");

const ways = new Map();

function markerId(player) {
  return `way:${player.id}`;
}

function to(player) {
  return ways.get(player.id) ?? 0;
}

function clear(player) {
  if (ways.delete(player.id)) World.removeMarker(markerId(player), RESOURCE);
}

async function show(player, character, { id }) {
  const { title, place } = Lodgings.demand(id);
  if (to(player) === id) {
    clear(player);
    return Locale.text("way.off", { title });
  }
  await World.setMarker({ id: markerId(player), module: RESOURCE, name: title, place, audience: [player], showOnHud: true });
  ways.set(player.id, id);
  return Locale.text("way.on", { title });
}

function reach(player, lodgingId) {
  if (to(player) === lodgingId) clear(player);
}

module.exports = { to, show, reach, clear };
