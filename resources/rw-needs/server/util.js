// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const Notify = Core.service("notify");
const { RESOURCE } = require("./defaults.js");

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

function isConnected(player) {
  return Boolean(player) && player.connected !== false;
}

function send(player, name, data) {
  if (isConnected(player)) player.emit(name, JSON.stringify(data));
}

function say(player, text) {
  if (isConnected(player)) player.sendChat(text);
}

function inform(player, title, text, kind) {
  if (!isConnected(player)) return;
  try {
    Notify.info(player, { title, text, kind });
  } catch (err) {
    report(err);
  }
}

function announce(name, data) {
  try {
    Promise.resolve(Events.emit(name, data)).catch(report);
  } catch (err) {
    report(err);
  }
}

function locate(player) {
  if (!isConnected(player)) return null;
  const location = player.location?.();
  const position = player.position;
  if (!location || !position) return null;
  return {
    area: String(location.areaId ?? ""),
    region: String(location.regionId ?? ""),
    yaw: Number(location.yaw) || 0,
    x: position.x,
    y: position.y,
    z: position.z,
  };
}

function distance(a, b) {
  if (!a || !b || a.area.toLowerCase() !== b.area.toLowerCase()) return Infinity;
  return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
}

module.exports = { report, safe, isConnected, send, say, inform, announce, locate, distance };
