// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const { RESOURCE, light: settings } = require("./config.js");
const { report, isConnected } = require("./base.js");

const REACH = 400;
const SEEN_FROM = 700;
const COLOR = { r: 1, g: 0.82, b: 0.52 };

const shining = new Set();

function keyOf(player) {
  return `${RESOURCE}:${player.id}`;
}

function put(player, at) {
  const here = player.position;
  const isNear = here && [at.x, at.y, at.z].every(Number.isFinite) && Math.hypot(at.x - here.x, at.y - here.y, at.z - here.z) <= REACH;
  if (!settings.enabled || !isConnected(player) || !isNear) return;
  try {
    const { intensity, radius, temperature, seconds } = settings;
    Light.create(keyOf(player), "point", {
      x: at.x,
      y: at.y,
      z: at.z,
      color: COLOR,
      intensity,
      radius,
      temperature,
      shadows: false,
      ttl: seconds,
      streamRange: SEEN_FROM,
      drawDistance: SEEN_FROM,
      virtualWorld: player.virtualWorld ?? 0,
      map: player.location()?.areaId ?? "",
    });
    shining.add(keyOf(player));
  } catch (err) {
    report(err);
  }
}

function putOutKey(key) {
  if (!shining.delete(key)) return;
  try {
    Light.destroy(key);
  } catch (err) {
    report(err);
  }
}

function putOut(player) {
  if (player) putOutKey(keyOf(player));
}

function putOutAll() {
  [...shining].forEach(putOutKey);
}

module.exports = { put, putOut, putOutAll };
