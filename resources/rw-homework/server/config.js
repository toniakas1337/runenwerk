// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const DEFAULTS = require("./defaults.js");

const RESOURCE = "rw-homework";
const MINUTE_MS = 60000;
const HOUR_MS = 3600000;
const DAY_MS = 86400000;

const settings = Core.config(RESOURCE, DEFAULTS);

function warn(name) {
  console.warn(`[${RESOURCE}] The setting ${name} is not usable, the default applies.`);
}

function read(section, name, isValid) {
  const value = settings[section]?.[name];
  if (isValid(value)) return value;
  warn(`${section}.${name}`);
  return DEFAULTS[section][name];
}

function readTop(name, isValid) {
  if (isValid(settings[name])) return settings[name];
  warn(name);
  return DEFAULTS[name];
}

function int(from, to) {
  return (value) => Number.isInteger(value) && value >= from && value <= to;
}

function number(from, to) {
  return (value) => typeof value === "number" && value >= from && value <= to;
}

function listOf(isValid, most) {
  return (value) => Array.isArray(value) && value.length <= most && value.every(isValid);
}

function isBoolean(value) {
  return typeof value === "boolean";
}

function isWord(value) {
  return typeof value === "string" && value.length <= 64;
}

function isFalling(value) {
  return listOf(number(0, 1), 9)(value) && value.length > 0 && value.every((share, index) => index === 0 || share < value[index - 1]);
}

const essayMin = read("essay", "min", int(1, 5000));
const essayMax = read("essay", "max", int(1, 8000));

module.exports = {
  RESOURCE,
  permission: readTop("permission", isWord),
  exemptGroups: readTop("exemptGroups", listOf(isWord, 50)),
  calendar: {
    isOn: read("calendar", "isOn", isBoolean),
    afterMs: read("calendar", "afterDays", number(0, 6)) * DAY_MS,
    leastMs: read("calendar", "leastDaysLeft", number(0, 7)) * DAY_MS,
    compulsoryOnly: read("calendar", "compulsoryOnly", isBoolean),
  },
  questions: {
    tries: read("questions", "tries", int(1, 20)),
    pauseMs: read("questions", "pauseMinutes", number(0, 1440)) * MINUTE_MS,
    readFirst: read("questions", "readFirst", isBoolean),
  },
  shares: read("marks", "shares", isFalling),
  essay: {
    min: Math.min(essayMin, essayMax),
    max: essayMax,
    waitMs: read("essay", "waitDays", number(0, 60)) * DAY_MS,
  },
  teacher: {
    questionMax: read("teacher", "questionMax", int(20, 600)),
    remarkMax: read("teacher", "remarkMax", int(20, 600)),
    weeksAhead: read("teacher", "weeksAhead", int(0, 8)),
    leastMs: read("teacher", "leastHours", number(0, 168)) * HOUR_MS,
    openMax: read("teacher", "openMax", int(1, 100)),
  },
  points: {
    byGrade: read("points", "byGrade", listOf(int(0, 100), 10)),
    perWeek: read("points", "perWeek", int(0, 1000)),
  },
  missed: { leastMs: read("missed", "leastHours", number(0, 168)) * HOUR_MS },
  entries: read("record", "entries", int(5, 200)),
  blocked: readTop("blocked", listOf(isWord, 500)),
  notices: readTop("notices", isBoolean),
};
