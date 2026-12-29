// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const { isOnline } = require("./base.js");

const HALF_TURN = 180;
const FEET_CM = 90;

function locate(player) {
  const location = isOnline(player) ? player.location?.() : null;
  const position = location ? player.position : null;
  if (!position) return null;
  const map = String(location.areaId ?? "").trim();
  return {
    map,
    area: map.toLowerCase(),
    region: String(location.regionId ?? "").trim().toLowerCase(),
    world: player.virtualWorld ?? 0,
    x: position.x,
    y: position.y,
    z: position.z,
    yaw: Number(location.yaw) || 0,
  };
}

function distance(a, b) {
  if (!a || !b || a.area !== b.area || a.world !== b.world) return Infinity;
  return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
}

function isNear(a, b, { radius, height }) {
  return distance(a, b) <= radius && Math.abs(a.z - b.z) <= height;
}

function angle(from, to) {
  const direction = (Math.atan2(to.y - from.y, to.x - from.x) * HALF_TURN) / Math.PI;
  return Math.abs(((direction - from.yaw + 3 * HALF_TURN) % (2 * HALF_TURN)) - HALF_TURN);
}

function ahead(here, length) {
  const turn = (here.yaw * Math.PI) / HALF_TURN;
  return { ...here, x: here.x + Math.cos(turn) * length, y: here.y + Math.sin(turn) * length };
}

function floor(spot) {
  return { x: spot.x, y: spot.y, z: spot.z - FEET_CM };
}

module.exports = { locate, distance, isNear, angle, ahead, floor };
