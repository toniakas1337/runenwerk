// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;

const RESOURCE = "rw-combat";
const CM_PER_METRE = 100;
const SECOND_MS = 1000;
const MINUTE_MS = 60000;
const KEY = /^[a-z0-9]{1,10}$/;
const DEFAULTS = {
  castle: { prefixes: ["HOG_"], regions: ["Hogwarts"], areas: [] },
  downedMin: 5,
  weaknessMin: 5,
  healthAfterHelp: 0.25,
  healthInHospitalWing: 0.4,
  damageWhileWeak: 0.6,
  healerJob: "healer",
  potion: "WoundCleaning",
  potionName: "",
  help: { radiusM: 3, durationS: 6 },
  fallback: "FT_HW_HospitalWing",
  key: "h",
};

const Locale = Core.locale(RESOURCE);
const config = Core.config(RESOURCE, DEFAULTS);

function number(value, fallback) {
  return Number(value) > 0 ? Number(value) : fallback;
}

function fromZero(value, fallback) {
  return Number.isFinite(Number(value)) && Number(value) >= 0 ? Number(value) : fallback;
}

function share(value, fallback) {
  return Number(value) > 0 && Number(value) <= 1 ? Number(value) : fallback;
}

function word(value, fallback) {
  return typeof value === "string" && value.trim() ? value.trim() : fallback;
}

function lowerCase(value) {
  return (Array.isArray(value) ? value : []).map((entry) => String(entry).trim().toLowerCase()).filter(Boolean);
}

function readKey(value) {
  const key = String(value ?? "").toLowerCase();
  return KEY.test(key) ? key : DEFAULTS.key;
}

module.exports = {
  RESOURCE,
  SECOND_MS,
  castle: {
    prefixes: lowerCase(config.castle?.prefixes),
    regions: lowerCase(config.castle?.regions),
    areas: lowerCase(config.castle?.areas),
  },
  downedTime: number(config.downedMin, DEFAULTS.downedMin) * MINUTE_MS,
  weakTime: fromZero(config.weaknessMin, DEFAULTS.weaknessMin) * MINUTE_MS,
  healthAfterHelp: share(config.healthAfterHelp, DEFAULTS.healthAfterHelp),
  healthInHospitalWing: share(config.healthInHospitalWing, DEFAULTS.healthInHospitalWing),
  damageWhileWeak: share(config.damageWhileWeak, DEFAULTS.damageWhileWeak),
  healerJob: word(config.healerJob, DEFAULTS.healerJob).toLowerCase(),
  potion: word(config.potion, DEFAULTS.potion),
  potionName: word(config.potionName, Locale.text("potion.name")),
  radius: number(config.help?.radiusM, DEFAULTS.help.radiusM) * CM_PER_METRE,
  helpTime: number(config.help?.durationS, DEFAULTS.help.durationS) * SECOND_MS,
  fallback: word(config.fallback, DEFAULTS.fallback),
  key: readKey(config.key),
};
