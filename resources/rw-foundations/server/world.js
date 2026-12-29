// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const crypto = require("node:crypto");
const Interact = Imports.get("hmp-interact");
const Blips = Imports.get("hmp-blips");
const Spawn = Imports.get("hmp-spawn");

const ICON = "UI_T_MiniMap_Waypoint";
const PLAIN_ID = /^[A-Za-z0-9][A-Za-z0-9_.:-]{0,63}$/;

function plainId(id) {
  return PLAIN_ID.test(id) ? id : crypto.createHash("sha256").update(id).digest("hex");
}

function point({ x, y, z }) {
  return { x, y, z };
}

function destination({ id, name, text, place }) {
  return { ...point(place), areaId: place.area, yaw: place.yaw, key: id, label: name, description: text };
}

function registerSpot({ id, module, name, text, place, radius, character, world, priority, run }) {
  return Interact.register({
    id: plainId(id),
    resource: module,
    label: name,
    description: text,
    position: point(place),
    areaId: place.area,
    radius,
    requirements: { character: true },
    ...(Number.isInteger(world) ? { virtualWorld: world } : {}),
    ...(Number.isFinite(priority) ? { priority } : {}),
    ...(character ? { character: { characterId: character.model, yaw: place.yaw, label: character.name } } : {}),
    handler: ({ player }) => run(player),
  });
}

async function setMarker({ id, module, name, place, audience, showOnHud }) {
  const marker = await Blips.markers.upsert({
    resource: module,
    id: plainId(id),
    kind: "marker",
    position: point(place),
    icon: ICON,
    label: name,
    ttl: 0,
    areaId: place.area,
    audience,
    showOnHud: Boolean(showOnHud),
  });
  return marker.key;
}

function removeMarker(id, module) {
  return Blips.markers.remove(plainId(id), module);
}

function registerSpawn(spawn) {
  return Spawn.locations.register({ ...destination(spawn), resource: spawn.module });
}

async function send(player, where) {
  await Spawn.spawn(player, destination(where));
}

module.exports = { registerSpot, setMarker, removeMarker, registerSpawn, send };
