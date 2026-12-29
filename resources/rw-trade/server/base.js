// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const Characters = Core.service("characters");
const Notify = Core.service("notify");
const { RESOURCE } = require("./config.js");

const Locale = Core.locale(RESOURCE);

class Refusal extends Error {}

function report(err) {
  console.error(`[${RESOURCE}] ${err?.stack ?? err}`);
}

function safe(run) {
  return (...values) => {
    try {
      const pass = run(...values);
      if (typeof pass?.catch === "function") pass.catch(report);
    } catch (err) {
      report(err);
    }
  };
}

function refuse(key, values) {
  throw new Refusal(Locale.text(key, values));
}

function isConnected(player) {
  return Boolean(player) && player.connected !== false;
}

function plays(player, characterId) {
  return isConnected(player) && Characters.isActive(player, characterId);
}

function send(player, name, data = {}) {
  if (isConnected(player)) player.emit(`${RESOURCE}:${name}`, JSON.stringify(data));
}

function inform(player, text, kind) {
  if (!text || !isConnected(player)) return;
  try {
    Notify.info(player, { title: Locale.text("title"), text, kind });
  } catch (err) {
    report(err);
  }
}

function announce(what, data) {
  safe(() => Events.emit(`rw:trade:${what}`, data))();
}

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

function wholeAmount(value, min, max, key, values) {
  if (!Number.isInteger(value) || value < min || value > max) refuse(key, values);
  return value;
}

module.exports = { Locale, Refusal, report, safe, refuse, isConnected, plays, send, inform, announce, locate, distance, wholeAmount };
