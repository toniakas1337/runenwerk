// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const DEFAULTS = require("./defaults.js");

const RESOURCE = "rw-housetasks";
const HOUSES = ["gryffindor", "hufflepuff", "ravenclaw", "slytherin"];
const DAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
const SECOND_MS = 1000;
const HOUR_MS = 3600000;
const DAY_MS = 86400000;
const TIME = /^([01]\d|2[0-3]):([0-5]\d)$/;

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

function isBoolean(value) {
  return typeof value === "boolean";
}

function isWord(value) {
  return typeof value === "string" && value.length <= 64;
}

function isWordList(value) {
  return Array.isArray(value) && value.every(isWord);
}

function isTimeZone(value) {
  if (typeof value !== "string" || !value) return false;
  try {
    return Boolean(new Intl.DateTimeFormat("en", { timeZone: value }));
  } catch {
    return false;
  }
}

const [hour, minute] = read("week", "time", (value) => typeof value === "string" && TIME.test(value)).split(":").map(Number);

module.exports = {
  RESOURCE,
  HOUSES,
  SECOND_MS,
  HOUR_MS,
  DAY_MS,
  week: {
    day: DAYS.indexOf(read("week", "day", (value) => DAYS.includes(value))),
    hour,
    minute,
    timeZone: read("week", "timeZone", isTimeZone),
    minDays: read("week", "minDays", number(0, 6)),
  },
  draw: {
    pauseWeeks: read("draw", "pauseWeeks", int(1, 20)),
    seenTime: read("draw", "seenDays", number(1, 365)) * DAY_MS,
  },
  share: { perWeek: read("share", "perWeek", number(1, 20)) },
  members: {
    least: read("members", "least", int(1, 100)),
    activeDays: read("members", "activeDays", int(1, 90)),
    exemptGroups: read("members", "exemptGroups", isWordList),
    graduates: read("members", "graduates", isBoolean),
  },
  duel: { forfeitSeconds: read("duel", "forfeitS", int(0, 600)) },
  rewards: {
    goal: read("rewards", "goal", int(0, 1000)),
    best: read("rewards", "best", int(0, 1000)),
    bestFrom: read("rewards", "bestFrom", number(0, 1)),
  },
  announce: readTop("announce", isBoolean),
  notices: readTop("notices", isBoolean),
  permission: readTop("permission", isWord),
  record: { weeks: read("record", "weeks", int(1, 52)) },
  tasks: settings.tasks,
  defaultTasks: DEFAULTS.tasks,
};
