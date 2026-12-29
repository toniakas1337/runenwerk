// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { RESOURCE, night } = require("./config.js");

const Curfew = Core.service("curfew", ["isOn", "since"]);

const DAY_MINUTES = 1440;
const MINUTE_MS = 60000;
const SECOND_MS = 1000;

let isReported = false;

function readWorld() {
  const { hour, minute } = World;
  if (Number.isInteger(hour) && Number.isInteger(minute)) return hour * 60 + minute;
  if (!isReported) console.warn(`[${RESOURCE}] The world reports no time of day, so the forbidden shelves stay chained. Set night.clock to "real" to use the time of the server.`);
  isReported = true;
  return null;
}

function minuteNow() {
  if (night.clock === "world") return readWorld();
  const now = new Date();
  return now.getHours() * 60 + now.getMinutes();
}

function msPerMinute() {
  if (night.clock === "real") return MINUTE_MS;
  const speed = Number(World.timeScale);
  return speed > 0 ? SECOND_MS / speed : 0;
}

function isWithin(minute) {
  if (night.from < night.to) return minute >= night.from && minute < night.to;
  return minute >= night.from || minute < night.to;
}

function isOn() {
  if (Core.has("curfew")) return Curfew.isOn() === true;
  const minute = minuteNow();
  return minute !== null && night.from !== night.to && isWithin(minute);
}

function since() {
  if (Core.has("curfew")) return Number(Curfew.since()) || 0;
  const minute = minuteNow();
  if (minute === null) return Date.now();
  return Date.now() - ((minute - night.from + DAY_MINUTES) % DAY_MINUTES) * msPerMinute();
}

module.exports = { isOn, since };
