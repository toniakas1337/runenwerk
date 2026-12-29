// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const { castle, allowed } = require("./config.js");
const { isOnline } = require("./base.js");
const Spots = require("./spots.js");

const HALF_TURN = 180;

function isCastle(area, region) {
  if (castle.areas.includes(area) || castle.regions.includes(region)) return true;
  return castle.prefixes.some((prefix) => region.startsWith(prefix));
}

function locate(player) {
  const location = isOnline(player) ? player.location?.() : null;
  const position = location ? player.position : null;
  if (!position) return null;
  const area = String(location.areaId ?? "").trim().toLowerCase();
  const region = String(location.regionId ?? "").trim().toLowerCase();
  return {
    area,
    region,
    world: player.virtualWorld ?? 0,
    x: position.x,
    y: position.y,
    z: position.z,
    yaw: Number(location.yaw) || 0,
    isInCastle: isCastle(area, region),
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

function isAllowed(here, house) {
  const words = [...allowed.everyone, ...(allowed.houses[house] ?? [])];
  if (words.some((word) => here.region.includes(word))) return true;
  return Spots.all().some((spot) => {
    if (spot.house && spot.house !== house) return false;
    return spot.area === here.area && Math.hypot(here.x - spot.x, here.y - spot.y, here.z - spot.z) <= spot.radius;
  });
}

module.exports = { locate, distance, isNear, angle, isAllowed };
