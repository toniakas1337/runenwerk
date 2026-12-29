// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;

const RESOURCE = "rw-travel";
const CM_PER_METRE = 100;
const SECOND_MS = 1000;
const MINUTE_MS = 60000;
const DEFAULTS = {
  permission: "world",
  reachM: 3,
  limit: 80,
  keepDays: 180,
  takesAccount: true,
  closeMapTravel: false,
  fightPauseSeconds: 30,
  trips: { amount: 6, minutes: 10 },
  floo: { price: 3, seconds: 3, lookSeconds: 3 },
  carriage: { price: 1, seconds: 60, maxPrice: 50, maxSeconds: 300, mapMarker: true },
  effects: {
    fire: "/Game/VFX/Particles/Magic/FlooPowder/VFX_NS_Floo_Fire.VFX_NS_Floo_Fire",
    fireSeconds: 5,
  },
  sounds: {
    flooLeave: "fast_travel_start",
    flooArrive: "fast_travel_end",
    carriage: "com14_wagon_rolling_lp",
    carriageEnd: "com14_wagon_rolling_lp_stop",
  },
};

const settings = Core.config(RESOURCE, DEFAULTS);

function pick(value, fallback, name, isValid) {
  if (isValid(value)) return value;
  console.warn(`[${RESOURCE}] The setting ${name} is not usable, the default applies.`);
  return fallback;
}

function top(name, isValid) {
  return pick(settings[name], DEFAULTS[name], name, isValid);
}

function read(section, name, isValid) {
  return pick(settings[section]?.[name], DEFAULTS[section][name], `${section}.${name}`, isValid);
}

function whole(from, to) {
  return (value) => Number.isInteger(value) && value >= from && value <= to;
}

function number(from, to) {
  return (value) => typeof value === "number" && value >= from && value <= to;
}

function isBoolean(value) {
  return typeof value === "boolean";
}

function isText(value) {
  return typeof value === "string";
}

const tripMinutes = read("trips", "minutes", whole(1, 1440));
const maxPrice = read("carriage", "maxPrice", whole(0, 100000));
const maxSeconds = read("carriage", "maxSeconds", whole(10, 1800));

module.exports = {
  RESOURCE,
  SECOND_MS,
  permission: top("permission", (value) => isText(value) && value !== ""),
  reach: top("reachM", number(1, 20)) * CM_PER_METRE,
  limit: top("limit", whole(0, 500)),
  keepDays: top("keepDays", whole(1, 3650)),
  takesAccount: top("takesAccount", isBoolean),
  closesMapTravel: top("closeMapTravel", isBoolean),
  fightPauseMs: top("fightPauseSeconds", number(0, 3600)) * SECOND_MS,
  trips: { amount: read("trips", "amount", whole(1, 1000)), minutes: tripMinutes, windowMs: tripMinutes * MINUTE_MS },
  floo: {
    price: read("floo", "price", whole(0, 100000)),
    waitMs: read("floo", "seconds", number(1, 30)) * SECOND_MS,
    lookMs: read("floo", "lookSeconds", number(1, 60)) * SECOND_MS,
  },
  carriage: {
    price: Math.min(read("carriage", "price", whole(0, 100000)), maxPrice),
    seconds: Math.min(read("carriage", "seconds", whole(10, 1800)), maxSeconds),
    maxPrice,
    maxSeconds,
    hasMarker: read("carriage", "mapMarker", isBoolean),
  },
  effects: { fire: read("effects", "fire", isText), fireSeconds: read("effects", "fireSeconds", number(1, 60)) },
  sounds: {
    flooLeave: read("sounds", "flooLeave", isText),
    flooArrive: read("sounds", "flooArrive", isText),
    carriage: read("sounds", "carriage", isText),
    carriageEnd: read("sounds", "carriageEnd", isText),
  },
};
