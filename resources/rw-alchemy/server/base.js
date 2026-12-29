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
  if (!isConnected(player)) return;
  try {
    Notify.info(player, { title: Locale.text("title"), text, kind });
  } catch (err) {
    report(err);
  }
}

function announce(what, data) {
  try {
    Promise.resolve(Events.emit(`rw:alchemy:${what}`, data)).catch(report);
  } catch (err) {
    report(err);
  }
}

function playClip(player, clip) {
  if (!clip) return;
  try {
    player.playClip(clip, { loop: true });
  } catch (err) {
    console.warn(`[${RESOURCE}] The clip ${clip} does not play: ${err.message}`);
  }
}

function stopClip(player, clip) {
  if (!clip || !isConnected(player)) return;
  try {
    player.stopClip();
  } catch (err) {
    console.warn(`[${RESOURCE}] The clip cannot be stopped: ${err.message}`);
  }
}

function locate(player) {
  const here = player.position;
  const location = player.location();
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
  if (!a || !b || a.area !== b.area || (a.world ?? 0) !== (b.world ?? 0)) return Infinity;
  return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
}

module.exports = { Locale, Refusal, report, safe, refuse, isConnected, plays, send, inform, announce, playClip, stopClip, locate, distance };
