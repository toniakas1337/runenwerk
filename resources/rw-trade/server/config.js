// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;

const RESOURCE = "rw-trade";
const CM_PER_METRE = 100;
const SECOND_MS = 1000;
const MINUTE_MS = 60000;
const DEFAULTS = {
  permission: "world",
  blocked: [],
  keepDays: 180,
  hand: {
    distanceM: 3,
    answerSeconds: 30,
    pauseSeconds: 60,
    settleSeconds: 2,
    idleMinutes: 5,
    maxGoods: 8,
    maxCoins: 5000,
  },
  counters: {
    limit: 60,
    reachM: 3,
    maxKinds: 12,
    maxPieces: 200,
    maxPrice: 200,
    feePercent: 0,
    takesAccount: true,
    mapMarker: true,
    characterModel: "",
  },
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

function isText(value) {
  return typeof value === "string";
}

const metres = read("hand", "distanceM", number(1, 20));

module.exports = {
  RESOURCE,
  permission: pick(settings.permission, DEFAULTS.permission, "permission", (value) => isText(value) && value !== ""),
  blocked: new Set(pick(settings.blocked, DEFAULTS.blocked, "blocked", (value) => Array.isArray(value) && value.every(isText)).map((item) => item.toLowerCase())),
  keepDays: pick(settings.keepDays, DEFAULTS.keepDays, "keepDays", whole(1, 3650)),
  hand: {
    metres,
    distance: metres * CM_PER_METRE,
    answerMs: read("hand", "answerSeconds", number(5, 300)) * SECOND_MS,
    pauseMs: read("hand", "pauseSeconds", number(0, 3600)) * SECOND_MS,
    settleMs: read("hand", "settleSeconds", number(0, 30)) * SECOND_MS,
    idleMs: read("hand", "idleMinutes", number(1, 120)) * MINUTE_MS,
    maxGoods: read("hand", "maxGoods", whole(1, 8)),
    maxCoins: read("hand", "maxCoins", whole(0, 999999)),
  },
  counters: {
    limit: read("counters", "limit", whole(0, 500)),
    reach: read("counters", "reachM", number(1, 20)) * CM_PER_METRE,
    maxKinds: read("counters", "maxKinds", whole(1, 60)),
    maxPieces: read("counters", "maxPieces", whole(1, 10000)),
    maxPrice: read("counters", "maxPrice", whole(1, 100000)),
    feePercent: read("counters", "feePercent", number(0, 90)),
    takesAccount: read("counters", "takesAccount", isBoolean),
    hasMarker: read("counters", "mapMarker", isBoolean),
    characterModel: read("counters", "characterModel", isText),
  },
};
