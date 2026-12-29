// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { near } = require("./config.js");
const { isConnected } = require("./base.js");

const Characters = Core.service("characters");

const PEOPLE_MAX = 6;

function locate(player) {
  if (!isConnected(player)) return null;
  const here = player.position;
  const location = player.location?.();
  if (!here || !location?.areaId) return null;
  return {
    x: here.x,
    y: here.y,
    z: here.z,
    area: String(location.areaId),
    yaw: Number.isFinite(location.yaw) ? location.yaw : 0,
    world: player.virtualWorld ?? 0,
  };
}

function distance(a, b) {
  if (!a || !b || a.area.toLowerCase() !== b.area.toLowerCase() || a.world !== b.world) return Infinity;
  return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
}

function people(player, characterId) {
  const here = locate(player);
  return Characters.sessions()
    .filter((session) => session.character && session.character.id !== characterId && session.player.isVisible?.() !== false)
    .map((session) => ({ name: session.character.name, gap: distance(here, locate(session.player)) }))
    .filter(({ gap }) => gap <= near)
    .sort((a, b) => a.gap - b.gap)
    .slice(0, PEOPLE_MAX)
    .map(({ name }) => name);
}

module.exports = { locate, people };
