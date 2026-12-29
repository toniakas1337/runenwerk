// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { RESOURCE } = require("./config.js");

const Characters = Core.service("characters");
const Notify = Core.service("notify");

const Locale = Core.locale(RESOURCE);
const DAY_MS = 86400000;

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

function refuseCount(key, count, values) {
  throw new Refusal(Locale.plural(key, count, values));
}

function explain(err) {
  if (err instanceof Refusal) return err.message;
  report(err);
  return Locale.text("failed");
}

function isConnected(player) {
  return Boolean(player) && player.connected !== false;
}

function plays(player, characterId) {
  return isConnected(player) && Characters.isActive(player, characterId);
}

function limitKey(player) {
  return String(player.accountId || player.id);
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

function tell(characterId, text, kind) {
  inform(Characters.playerOf(characterId), text, kind);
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
    region: String(location.regionId ?? ""),
    yaw: Number.isFinite(location.yaw) ? location.yaw : 0,
    world: player.virtualWorld ?? 0,
  };
}

function distance(a, b) {
  if (!a || !b || a.area.toLowerCase() !== b.area.toLowerCase() || a.world !== b.world) return Infinity;
  return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
}

function daysSince(time) {
  return Math.floor((Date.now() - time) / DAY_MS);
}

module.exports = { Locale, DAY_MS, Refusal, report, safe, refuse, refuseCount, explain, isConnected, plays, limitKey, send, inform, tell, locate, distance, daysSince };
