// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;

const RESOURCE = "rw-housing";
const CM_PER_METRE = 100;
const SECOND_MS = 1000;
const MINUTE_MS = 60000;
const HOUR_MS = 3600000;
const DAY_MS = 86400000;
const KINDS = ["room", "flat"];
const DEFAULTS = {
  permissions: { manage: "world", inspect: "audit" },
  limits: { lodgings: 100, rooms: 50, perCharacter: 1 },
  tenants: { groups: [], jobs: [] },
  kinds: {
    room: { rent: 10, pieces: 150, keys: 3 },
    flat: { rent: 25, pieces: 400, keys: 6 },
  },
  rent: { days: 7, graceDays: 7, aheadWeeks: 4, remindHours: 24, checkMinutes: 5, max: 1000, takesPouch: true, refundsOnEviction: true },
  door: { reachM: 2, leaveM: 40, fightPauseSeconds: 10 },
  keys: { distanceM: 3 },
  knock: { answerSeconds: 20, pauseSeconds: 10 },
  chest: { maxKinds: 40, blocked: [] },
  logDays: 90,
};

const settings = Core.config(RESOURCE, DEFAULTS);

function pick(value, fallback, name, isValid) {
  if (isValid(value)) return value;
  console.warn(`[${RESOURCE}] The setting ${name} is not usable, the default applies.`);
  return fallback;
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

function isFilled(value) {
  return typeof value === "string" && value !== "";
}

function isList(value) {
  return Array.isArray(value) && value.every(isFilled);
}

const maxRent = read("rent", "max", whole(1, 1000000));

function readKind(id) {
  const own = settings.kinds?.[id];
  const preset = DEFAULTS.kinds[id];
  return [id, {
    id,
    rent: pick(own?.rent, Math.min(preset.rent, maxRent), `kinds.${id}.rent`, whole(0, maxRent)),
    pieces: pick(own?.pieces, preset.pieces, `kinds.${id}.pieces`, whole(1, 100000)),
    keys: pick(own?.keys, preset.keys, `kinds.${id}.keys`, whole(0, 30)),
  }];
}

const keyMetres = read("keys", "distanceM", number(1, 20));

module.exports = {
  RESOURCE,
  SECOND_MS,
  CM_PER_METRE,
  DAY_MS,
  permissions: { manage: read("permissions", "manage", isFilled), inspect: read("permissions", "inspect", isFilled) },
  limits: {
    lodgings: read("limits", "lodgings", whole(0, 1000)),
    rooms: read("limits", "rooms", whole(0, 1000)),
    perCharacter: read("limits", "perCharacter", whole(1, 50)),
  },
  tenants: { groups: read("tenants", "groups", isList), jobs: read("tenants", "jobs", isList) },
  kinds: new Map(KINDS.map(readKind)),
  rent: {
    days: read("rent", "days", number(0.01, 365)),
    weekMs: Math.round(read("rent", "days", number(0.01, 365)) * DAY_MS),
    graceDays: read("rent", "graceDays", number(0, 365)),
    graceMs: Math.round(read("rent", "graceDays", number(0, 365)) * DAY_MS),
    aheadWeeks: read("rent", "aheadWeeks", whole(0, 52)),
    remindMs: read("rent", "remindHours", number(0, 720)) * HOUR_MS,
    checkMs: read("rent", "checkMinutes", number(0.05, 60)) * MINUTE_MS,
    max: maxRent,
    takesPouch: read("rent", "takesPouch", isBoolean),
    refundsOnEviction: read("rent", "refundsOnEviction", isBoolean),
  },
  door: {
    reach: read("door", "reachM", number(1, 20)) * CM_PER_METRE,
    leave: read("door", "leaveM", number(5, 500)) * CM_PER_METRE,
    fightPauseMs: read("door", "fightPauseSeconds", number(0, 600)) * SECOND_MS,
  },
  keys: { metres: keyMetres, distance: keyMetres * CM_PER_METRE },
  knock: {
    answerMs: read("knock", "answerSeconds", number(5, 120)) * SECOND_MS,
    pauseMs: read("knock", "pauseSeconds", number(1, 600)) * SECOND_MS,
  },
  chest: {
    maxKinds: read("chest", "maxKinds", whole(1, 200)),
    blocked: new Set(read("chest", "blocked", isList).map((item) => item.toLowerCase())),
  },
  logDays: pick(settings.logDays, DEFAULTS.logDays, "logDays", whole(1, 3650)),
};
