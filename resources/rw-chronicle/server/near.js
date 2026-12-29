// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { reading } = require("./config.js");
const { isOnline } = require("./base.js");

const Characters = Core.service("characters");

const NEARBY_MAX = 4;

function locate(player) {
  const location = isOnline(player) ? player.location?.() : null;
  const position = location ? player.position : null;
  if (!position) return null;
  return { area: String(location.areaId).toLowerCase(), world: player.virtualWorld ?? 0, x: position.x, y: position.y, z: position.z };
}

function distance(a, b) {
  const here = locate(a);
  const there = locate(b);
  if (!here || !there || here.area !== there.area || here.world !== there.world) return Infinity;
  return Math.hypot(here.x - there.x, here.y - there.y, here.z - there.z);
}

function isNear(a, b) {
  return distance(a, b) <= reading.radius;
}

function around(player) {
  return Characters.sessions()
    .filter((session) => session.character && session.player.id !== player.id)
    .map((session) => ({ character: session.character, distance: distance(player, session.player) }))
    .filter((entry) => entry.distance <= reading.radius)
    .sort((a, b) => a.distance - b.distance)
    .slice(0, NEARBY_MAX)
    .map(({ character }) => ({ id: character.id, name: character.name }));
}

module.exports = { isNear, around };
