// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { leaders } = require("./config.js");
const { isOnline, logError } = require("./base.js");

const Characters = Core.service("characters");
const Groups = Core.service("groups");
const Permissions = Core.service("permissions", ["can"]);

function locate(player) {
  const location = isOnline(player) ? player.location?.() : null;
  const position = location ? player.position : null;
  if (!position) return null;
  return { area: String(location.areaId).toLowerCase(), world: player.virtualWorld ?? 0, x: position.x, y: position.y, z: position.z };
}

function isAt(player, place, radius) {
  const here = locate(player);
  if (!here || here.area !== place.area || here.world !== place.world) return false;
  return Math.hypot(here.x - place.x, here.y - place.y, here.z - place.z) <= radius;
}

function around(place, radius) {
  return Characters.sessions()
    .filter(({ player, character }) => character && isAt(player, place, radius))
    .map(({ player }) => player);
}

async function canLead(player) {
  try {
    if (leaders.permission && Core.has("permissions") && (await Permissions.can(player, leaders.permission)) === true) return true;
    return Boolean(leaders.group) && (await Groups.has(player, leaders.group)) === true;
  } catch (err) {
    logError(err);
    return false;
  }
}

async function leadersAround(place, radius) {
  const crowd = around(place, radius);
  const rights = await Promise.all(crowd.map(canLead));
  return crowd.filter((_, index) => rights[index]);
}

module.exports = { locate, isAt, around, canLead, leadersAround };
