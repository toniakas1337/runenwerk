// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const Characters = Core.service("characters");
const Notify = Core.service("notify");
const { RESOURCE } = require("./config.js");

const TITLE = { min: 2, max: 40 };
const REASON = { min: 3, max: 120 };
const UNSEEN = /[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u2069\ufeff\s]+/g;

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

function announce(what, data) {
  safe(() => Events.emit(`rw:housing:${what}`, data))();
}

function coins(amount) {
  return Locale.plural("coins", amount);
}

function day(ms) {
  return new Intl.DateTimeFormat(Locale.code, { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }).format(ms);
}

function shortDay(ms) {
  return new Intl.DateTimeFormat(Locale.code, { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }).format(ms);
}

function readLine(value, { min, max }, key) {
  const text = String(value ?? "").replace(UNSEEN, " ").trim();
  if (text.length < min || text.length > max) refuse(key, { min, max });
  return text;
}

function readTitle(value) {
  return readLine(value, TITLE, "staff.badTitle");
}

function readReason(value) {
  return readLine(value, REASON, "staff.badReason");
}

function wholeAmount(value, max, key, values) {
  if (!Number.isInteger(value) || value < 1 || value > max) refuse(key, values);
  return value;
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

function isSameArea(a, b) {
  return a.area.toLowerCase() === b.area.toLowerCase();
}

function distance(a, b) {
  if (!a || !b || !isSameArea(a, b)) return Infinity;
  return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
}

module.exports = {
  Locale,
  report,
  safe,
  refuse,
  refuseCount,
  explain,
  isConnected,
  plays,
  limitKey,
  send,
  inform,
  announce,
  coins,
  day,
  shortDay,
  readTitle,
  readReason,
  wholeAmount,
  locate,
  isSameArea,
  distance,
};
