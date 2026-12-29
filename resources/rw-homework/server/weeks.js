// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const School = Core.service("school");
const { teacher } = require("./config.js");

const DAYS_PER_WEEK = 7;

function startOf(calendar, week) {
  const first = new Date(calendar.start);
  return new Date(first.getFullYear(), first.getMonth(), first.getDate() + (week - 1) * DAYS_PER_WEEK).getTime();
}

function endOf(calendar, week) {
  return startOf(calendar, week + 1);
}

function choices(calendar, now = Date.now()) {
  if (!calendar.schoolYear) return [];
  return Array.from({ length: teacher.weeksAhead + 1 }, (_, index) => calendar.week + index)
    .filter((week) => week <= calendar.weeks)
    .map((week) => ({ week, endsAt: endOf(calendar, week) }))
    .filter(({ endsAt }) => endsAt - now >= teacher.leastMs);
}

module.exports = { startOf, endOf, choices, now: () => School.calendar() };
