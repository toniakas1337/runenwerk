// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;

const RESOURCE = "rw-chronicle";
const CM_PER_METRE = 100;
const MINUTE_MS = 60000;
const HOUR_MS = 3600000;
const NOTE_LIMIT = 500;
const LONGEST_SWEEP_H = 500;
const DEFAULTS = {
  notes: { perDay: 3, maxLength: 240, isPublic: false },
  reading: { radiusM: 4, tellsOwner: true, tellPauseMin: 10, maxEntries: 400 },
  routine: { perDay: 3, keepDays: 60, keepNewest: 10, sweepHours: 24 },
};

const settings = Core.config(RESOURCE, DEFAULTS);

function read(section, name, isValid) {
  const value = settings[section]?.[name];
  if (isValid(value)) return value;
  console.warn(`[${RESOURCE}] The setting ${section}.${name} is not usable, the default applies.`);
  return DEFAULTS[section][name];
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

const metres = read("reading", "radiusM", number(1, 30));

module.exports = {
  RESOURCE,
  notes: {
    perDay: read("notes", "perDay", int(0, 50)),
    maxLength: read("notes", "maxLength", int(20, NOTE_LIMIT)),
    isPublic: read("notes", "isPublic", isBoolean),
  },
  reading: {
    metres,
    radius: metres * CM_PER_METRE,
    tellsOwner: read("reading", "tellsOwner", isBoolean),
    tellPause: read("reading", "tellPauseMin", number(0, 1440)) * MINUTE_MS,
    maxEntries: read("reading", "maxEntries", int(20, 1000)),
  },
  routine: {
    perDay: read("routine", "perDay", int(0, 50)),
    keepDays: read("routine", "keepDays", int(1, 3650)),
    keepNewest: read("routine", "keepNewest", int(0, 1000)),
    sweepEvery: read("routine", "sweepHours", number(1, LONGEST_SWEEP_H)) * HOUR_MS,
  },
};
