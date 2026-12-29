// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { room } = require("./config.js");
const { Locale, report, isConnected, locate } = require("./base.js");

const World = Core.service("world");

const OVERLAND = "Overland";
const OVERLAND_MAP = "/Game/Levels/Overland/Overland";
const ARRIVED = 0;

function isOutside(player) {
  return locate(player)?.area.toLowerCase() === OVERLAND.toLowerCase();
}

async function changeMap(player, { x, y, z, yaw }) {
  const { status } = await player.travelToMapAsync(OVERLAND_MAP, { position: { x, y, z }, yaw });
  if (status !== ARRIVED) throw new Error(`The journey out of the room ended with status ${status}`);
}

async function bring(player, place) {
  if (!place) {
    player.fastTravel(room.fallback);
    return;
  }
  if (isOutside(player)) {
    await World.send(player, { id: "society", name: Locale.text("room.outside"), place });
    return;
  }
  try {
    await changeMap(player, place);
  } catch (err) {
    if (!isConnected(player)) return;
    report(err);
    player.fastTravel(room.fallback);
  }
}

module.exports = { OVERLAND, isOutside, bring };
