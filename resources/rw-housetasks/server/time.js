// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const { DAY_MS, SECOND_MS, week } = require("./config.js");

const WEEK_DAYS = 7;
const FIELDS = { year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" };
const clock = new Intl.DateTimeFormat("en-CA", { timeZone: week.timeZone, hourCycle: "h23", ...FIELDS });

function wallTime(ms) {
  return Object.fromEntries(clock.formatToParts(ms).map(({ type, value }) => [type, Number(value)]));
}

function offsetAt(ms) {
  const { year, month, day, hour, minute, second } = wallTime(ms);
  return Date.UTC(year, month - 1, day, hour, minute, second) - Math.floor(ms / SECOND_MS) * SECOND_MS;
}

function fromWall(year, month, day, hour, minute) {
  const wall = Date.UTC(year, month - 1, day, hour, minute);
  return wall - offsetAt(wall - offsetAt(wall));
}

function dayOf(ms) {
  const { year, month, day } = wallTime(ms);
  return new Date(Date.UTC(year, month - 1, day)).toISOString().slice(0, 10);
}

function nextTurn(after) {
  const { year, month, day } = wallTime(after);
  const weekday = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
  const ahead = (week.day - weekday + WEEK_DAYS) % WEEK_DAYS;
  const turn = fromWall(year, month, day + ahead, week.hour, week.minute);
  return turn > after ? turn : fromWall(year, month, day + ahead + WEEK_DAYS, week.hour, week.minute);
}

function endFor(start) {
  return nextTurn(start + week.minDays * DAY_MS);
}

module.exports = { dayOf, nextTurn, endFor };
