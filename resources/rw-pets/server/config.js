// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;

const RESOURCE = "rw-pets";
const CM_PER_METRE = 100;
const SECOND_MS = 1000;
const MINUTE_MS = 60000;
const HOUR_MS = 3600000;
const FULL = 100;
const TREAT = "pet_treat";
const NAME_LONGEST = 20;
const KIND_ID = /^[a-z][a-z0-9_-]{0,31}$/;
const PLACES = ["shoulder", "follow"];
const POSES = ["stand", "sit", "lie", "sleep"];
const GAITS = ["walk", "jog", "sprint"];
const DEFAULTS = {
  permissions: { shops: "world", names: "warn" },
  kinds: {
    owl: { species: "Owl", price: 30, places: ["shoulder"], pose: "stand", carriesPost: true },
    cat: { species: "GreyCat", price: 20, places: ["follow", "shoulder"], pose: "sit" },
    toad: { species: "Toad", price: 8, places: ["shoulder"], pose: "sit" },
    rat: { species: "Rat", price: 8, places: ["shoulder"], pose: "stand" },
    puffskein: { species: "Puffskein", price: 25, places: ["shoulder", "follow"], pose: "sit" },
  },
  looksMax: 12,
  refundPercent: 50,
  name: { min: 2, max: 16, renameDays: 14, blocked: [] },
  care: {
    fullHours: 10,
    hungryBelow: 25,
    letterCost: 3,
    saveMinutes: 5,
    treatPrice: 1,
    treatWeight: 0.1,
    treatStack: 20,
    food: { [TREAT]: 50, meat_pie: 50, sandwich: 30, pumpkin_pasty: 25, apple: 15 },
  },
  company: { tickSeconds: 2, gait: "jog", catchUpMetres: 25, stayMetres: 30, hideInDuel: true, hideInClass: true },
  post: { speed: 2, awayMinutes: 15 },
  gift: { distanceMetres: 3, answerSeconds: 30, pauseSeconds: 60 },
  introduce: { distanceMetres: 6, pauseSeconds: 30 },
  nearMetres: 10,
  shops: { limit: 10, reachMetres: 3, tryOnSeconds: 60, mapMarker: true, characterModel: "" },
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

function isFilled(value) {
  return isText(value) && value !== "";
}

function readKind([id, raw]) {
  if (raw === false) return null;
  const isValid = KIND_ID.test(id) && isFilled(raw?.species) && whole(0, 1000000)(raw.price);
  if (!isValid) {
    console.warn(`[${RESOURCE}] The kind ${id} needs a species and a price in whole galleons, it is left out`);
    return null;
  }
  const places = (Array.isArray(raw.places) ? raw.places : []).filter((place) => PLACES.includes(place));
  return {
    id,
    species: raw.species,
    price: raw.price,
    places: places.length ? [...new Set(places)] : [PLACES[0]],
    pose: POSES.includes(raw.pose) ? raw.pose : POSES[0],
    size: number(0.01, 100)(raw.size) ? raw.size : null,
    scale: number(0.1, 10)(raw.scale) ? raw.scale : null,
    carriesPost: raw.carriesPost === true,
    name: isText(raw.name) ? raw.name.trim() : "",
    text: isText(raw.text) ? raw.text.trim() : "",
  };
}

const shortest = read("name", "min", whole(1, NAME_LONGEST));

module.exports = {
  RESOURCE,
  FULL,
  TREAT,
  PLACES,
  CM_PER_METRE,
  permissions: { shops: read("permissions", "shops", isFilled), names: read("permissions", "names", isFilled) },
  kinds: Object.entries(settings.kinds ?? {}).map(readKind).filter(Boolean),
  looksMax: pick(settings.looksMax, DEFAULTS.looksMax, "looksMax", whole(1, 60)),
  refundPercent: pick(settings.refundPercent, DEFAULTS.refundPercent, "refundPercent", number(0, 100)),
  name: {
    min: shortest,
    max: Math.max(shortest, read("name", "max", whole(1, NAME_LONGEST))),
    renameDays: read("name", "renameDays", number(0, 3650)),
    blocked: read("name", "blocked", (value) => Array.isArray(value) && value.every(isText)).map((word) => word.trim().toLowerCase()).filter(Boolean),
  },
  care: {
    fullMs: read("care", "fullHours", number(0.1, 10000)) * HOUR_MS,
    hungryBelow: read("care", "hungryBelow", number(0, FULL)),
    letterCost: read("care", "letterCost", number(0, FULL)),
    saveMs: read("care", "saveMinutes", number(0.5, 120)) * MINUTE_MS,
    treatPrice: read("care", "treatPrice", whole(0, 100000)),
    treatWeight: read("care", "treatWeight", number(0, 100)),
    treatStack: read("care", "treatStack", whole(1, 1000)),
    food: Object.entries(settings.care?.food ?? {}).filter(([, value]) => number(1, FULL)(value)).map(([item, value]) => ({ item, value })),
  },
  company: {
    tickMs: read("company", "tickSeconds", number(1, 60)) * SECOND_MS,
    gait: read("company", "gait", (value) => GAITS.includes(value)),
    catchUp: read("company", "catchUpMetres", number(5, 500)) * CM_PER_METRE,
    stay: read("company", "stayMetres", number(5, 500)) * CM_PER_METRE,
    hideInDuel: read("company", "hideInDuel", isBoolean),
    hideInClass: read("company", "hideInClass", isBoolean),
  },
  post: { speed: read("post", "speed", number(0.25, 4)), awayMs: read("post", "awayMinutes", number(1, 240)) * MINUTE_MS },
  gift: {
    metres: read("gift", "distanceMetres", number(1, 20)),
    distance: read("gift", "distanceMetres", number(1, 20)) * CM_PER_METRE,
    answerMs: read("gift", "answerSeconds", number(5, 300)) * SECOND_MS,
    pauseMs: read("gift", "pauseSeconds", number(0, 3600)) * SECOND_MS,
  },
  introduce: { distance: read("introduce", "distanceMetres", number(1, 50)) * CM_PER_METRE, pauseMs: read("introduce", "pauseSeconds", number(0, 3600)) * SECOND_MS },
  near: pick(settings.nearMetres, DEFAULTS.nearMetres, "nearMetres", number(1, 100)) * CM_PER_METRE,
  shops: {
    limit: read("shops", "limit", whole(0, 200)),
    reach: read("shops", "reachMetres", number(1, 20)) * CM_PER_METRE,
    tryOnMs: read("shops", "tryOnSeconds", number(5, 600)) * SECOND_MS,
    hasMarker: read("shops", "mapMarker", isBoolean),
    characterModel: read("shops", "characterModel", isText),
  },
};
