// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;

const RESOURCE = "rw-needs";
const CM_PER_METRE = 100;
const SECOND_MS = 1000;
const MINUTE_MS = 60000;
const FULL = 100;
const KINDS = ["food", "drink"];
const VISUALS = ["game", "none", "prep", "breakfast", "lunch", "dinner", "dessert"];
const CLOCK = /^([01]?\d|2[0-3]):([0-5]\d)$/;
const MEAL_ID = /^[a-z0-9][a-z0-9-]{0,23}$/;
const ABILITIES = "/Game/Pawn/Student/Abilities/Interactions/PartialBody";
const DEFAULTS = {
  drainPerHour: { hunger: 20, thirst: 26 },
  tickS: 60,
  saveMin: 5,
  start: 80,
  floor: 5,
  fedFrom: 70,
  lowBelow: 20,
  damageTaken: { fed: 0.9, low: 1.1 },
  gestures: {
    eat: `${ABILITIES}/ABL_EatFoodSmall.ABL_EatFoodSmall_C`,
    drink: `${ABILITIES}/ABL_DrinkWater.ABL_DrinkWater_C`,
  },
  items: {
    apple: { kind: "food", hunger: 12, thirst: 4, price: 1 },
    sandwich: { kind: "food", hunger: 30, thirst: 0, price: 1 },
    pumpkin_pasty: { kind: "food", hunger: 35, thirst: 0, price: 1 },
    treacle_tart: { kind: "food", hunger: 22, thirst: 0, price: 1 },
    meat_pie: { kind: "food", hunger: 55, thirst: 0, price: 2 },
    water: { kind: "drink", hunger: 0, thirst: 35, price: 0 },
    tea: { kind: "drink", hunger: 0, thirst: 40, price: 1 },
    pumpkin_juice: { kind: "drink", hunger: 5, thirst: 45, price: 1 },
    butterbeer: { kind: "drink", hunger: 8, thirst: 50, price: 2 },
  },
  carried: { weight: 0.2, maxStack: 10 },
  tables: { limit: 40, reachM: 3, hallRadiusM: 10, snackUpTo: 60 },
  meals: [
    { id: "breakfast", at: "08:00", visual: "breakfast" },
    { id: "lunch", at: "13:00", visual: "lunch" },
    { id: "dinner", at: "19:00", visual: "dinner" },
    { id: "supper", at: "22:30", visual: "dessert" },
    { id: "night", at: "02:00", visual: "dinner" },
  ],
  meal: { durationMin: 45, bonusMin: 120, between: "prep" },
  castle: { prefixes: ["HOG_"], regions: ["Hogwarts"], areas: [] },
};

const config = Core.config(RESOURCE, DEFAULTS);

function number(value, fallback) {
  return Number(value) > 0 ? Number(value) : fallback;
}

function fromZero(value, fallback) {
  return Number.isFinite(Number(value)) && Number(value) >= 0 ? Number(value) : fallback;
}

function level(value, fallback) {
  return Number(value) >= 0 && Number(value) <= FULL ? Number(value) : fallback;
}

function word(value) {
  return typeof value === "string" ? value.trim() : "";
}

function lowerCase(value) {
  return (Array.isArray(value) ? value : []).map((entry) => String(entry).trim().toLowerCase()).filter(Boolean);
}

function readVisual(value, fallback) {
  if (value === "") return "";
  return VISUALS.includes(value) ? value : fallback;
}

function readItem([id, raw]) {
  if (!raw || typeof raw !== "object") return null;
  return {
    id,
    kind: KINDS.includes(raw.kind) ? raw.kind : KINDS[0],
    hunger: level(raw.hunger, 0),
    thirst: level(raw.thirst, 0),
    price: Math.floor(fromZero(raw.price, 0)),
    name: word(raw.name),
    text: word(raw.text),
  };
}

function readMeal(raw) {
  const clock = CLOCK.exec(word(raw?.at));
  if (!clock || !MEAL_ID.test(word(raw?.id))) return null;
  return {
    id: raw.id,
    minute: Number(clock[1]) * 60 + Number(clock[2]),
    visual: readVisual(raw.visual, "dinner"),
    name: word(raw.name),
  };
}

const lowBelow = level(config.lowBelow, DEFAULTS.lowBelow);

module.exports = {
  RESOURCE,
  FULL,
  MINUTE_MS,
  drainPerHour: {
    hunger: fromZero(config.drainPerHour?.hunger, DEFAULTS.drainPerHour.hunger),
    thirst: fromZero(config.drainPerHour?.thirst, DEFAULTS.drainPerHour.thirst),
  },
  tick: number(config.tickS, DEFAULTS.tickS) * SECOND_MS,
  saveEvery: number(config.saveMin, DEFAULTS.saveMin) * MINUTE_MS,
  start: level(config.start, DEFAULTS.start),
  floor: Math.min(level(config.floor, DEFAULTS.floor), lowBelow),
  fedFrom: Math.max(level(config.fedFrom, DEFAULTS.fedFrom), lowBelow),
  lowBelow,
  damageTaken: {
    fed: fromZero(config.damageTaken?.fed, DEFAULTS.damageTaken.fed),
    low: fromZero(config.damageTaken?.low, DEFAULTS.damageTaken.low),
  },
  gestures: { eat: word(config.gestures?.eat), drink: word(config.gestures?.drink) },
  items: Object.entries(config.items ?? {}).map(readItem).filter(Boolean),
  carried: {
    weight: fromZero(config.carried?.weight, DEFAULTS.carried.weight),
    maxStack: Math.floor(number(config.carried?.maxStack, DEFAULTS.carried.maxStack)),
  },
  tableLimit: Math.floor(number(config.tables?.limit, DEFAULTS.tables.limit)),
  reach: number(config.tables?.reachM, DEFAULTS.tables.reachM) * CM_PER_METRE,
  hallRadius: number(config.tables?.hallRadiusM, DEFAULTS.tables.hallRadiusM) * CM_PER_METRE,
  snackUpTo: level(config.tables?.snackUpTo, DEFAULTS.tables.snackUpTo),
  meals: (Array.isArray(config.meals) ? config.meals : []).map(readMeal).filter(Boolean),
  mealTime: number(config.meal?.durationMin, DEFAULTS.meal.durationMin) * MINUTE_MS,
  bonusTime: fromZero(config.meal?.bonusMin, DEFAULTS.meal.bonusMin) * MINUTE_MS,
  between: readVisual(config.meal?.between, DEFAULTS.meal.between),
  castle: {
    prefixes: lowerCase(config.castle?.prefixes),
    regions: lowerCase(config.castle?.regions),
    areas: lowerCase(config.castle?.areas),
  },
};
