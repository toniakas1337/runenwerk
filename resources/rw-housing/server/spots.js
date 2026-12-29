// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { RESOURCE, door } = require("./config.js");
const { Locale } = require("./base.js");
const Lodgings = require("./lodgings.js");

const World = Core.service("world");

const open = new Map();
let onUse = () => {};

function register(what, { id, title }, place) {
  return World.registerSpot({
    id: `housing:${what}:${id}`,
    module: RESOURCE,
    name: Locale.text(`inside.${what}`),
    text: title,
    place,
    world: Lodgings.worldOf(id),
    radius: door.reach,
    run: (player) => onUse(player, what, id),
  });
}

function show(lodging, room) {
  if (open.has(lodging.id)) return;
  open.set(lodging.id, [register("exit", lodging, room.place), register("chest", lodging, room.chest)]);
}

function clear(lodgingId) {
  for (const remove of open.get(lodgingId) ?? []) remove();
  open.delete(lodgingId);
}

module.exports = { setUp: (use) => (onUse = use), show, clear };
