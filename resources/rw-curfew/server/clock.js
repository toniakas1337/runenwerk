// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const { RESOURCE, SECOND_MS, hours } = require("./config.js");

const DAY_MINUTES = 1440;
const REAL_MINUTES_PER_SECOND = 1 / 60;

let isReported = false;

function readWorld() {
  const { hour, minute } = World;
  if (Number.isInteger(hour) && Number.isInteger(minute)) return hour * 60 + minute;
  if (!isReported) console.warn(`[${RESOURCE}] The world reports no time of day, so there is no curfew. Set hours.clock to "real" to use the time of the server.`);
  isReported = true;
  return null;
}

function readReal() {
  const now = new Date();
  return now.getHours() * 60 + now.getMinutes();
}

function minuteNow() {
  return hours.clock === "real" ? readReal() : readWorld();
}

function minutesPerSecond() {
  return hours.clock === "real" ? REAL_MINUTES_PER_SECOND : Number(World.timeScale) || 0;
}

function isCurfew() {
  const minute = minuteNow();
  if (minute === null || hours.from === hours.to) return false;
  if (hours.from < hours.to) return minute >= hours.from && minute < hours.to;
  return minute >= hours.from || minute < hours.to;
}

function lastStart() {
  const minute = minuteNow();
  const speed = minutesPerSecond();
  if (minute === null || speed <= 0) return Date.now();
  return Date.now() - (((minute - hours.from + DAY_MINUTES) % DAY_MINUTES) / speed) * SECOND_MS;
}

function nightLength() {
  const speed = minutesPerSecond();
  return speed > 0 ? (((hours.to - hours.from + DAY_MINUTES) % DAY_MINUTES) / speed) * SECOND_MS : Infinity;
}

module.exports = { minuteNow, minutesPerSecond, isCurfew, lastStart, nightLength };
