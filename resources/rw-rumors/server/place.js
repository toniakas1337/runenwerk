// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const { isConnected, refuse } = require("./base.js");

const HALF_TURN = 180;
const FEET_CM = 90;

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

function demand(player) {
  const here = locate(player);
  if (!here || here.world !== 0) refuse("noPlace");
  return here;
}

function distance(a, b) {
  if (!a || !b || a.area.toLowerCase() !== b.area.toLowerCase() || (a.world ?? 0) !== (b.world ?? 0)) return Infinity;
  return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
}

function ahead(here, length) {
  const turn = (here.yaw * Math.PI) / HALF_TURN;
  return { ...here, x: here.x + Math.cos(turn) * length, y: here.y + Math.sin(turn) * length };
}

function standObject(key, model, place) {
  if (!model) return;
  const { x, y, z, yaw, area } = place;
  WorldObject.create(key, model, { x, y, z: z - FEET_CM, yaw, collision: false })?.setVirtualWorld(0, area);
}

function dropObject(key, model) {
  if (model) WorldObject.destroy(key);
}

module.exports = { locate, demand, distance, ahead, standObject, dropObject };
