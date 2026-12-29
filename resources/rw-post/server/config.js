// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;

const RESOURCE = "rw-post";
const SECOND_MS = 1000;
const MINUTE_MS = 60000;
const HOUR_MS = 3600000;
const DAY_MS = 86400000;
const CM_PER_METRE = 100;
const BODY_LIMIT = 4000;
const VOICES = ["female", "male"];
const DEFAULTS = {
  flightMin: { letter: 4, howler: 2 },
  postage: { letter: 1, howler: 15 },
  length: { letter: 1200, howler: 160 },
  perHour: 8,
  perRecipientHour: 4,
  howlerCooldownMin: 60,
  mailbox: 40,
  kept: 20,
  readDays: 14,
  unreadDays: 60,
  howler: { waitS: 90, radiusM: 15, voice: "" },
  owl: { species: "Owl", seconds: 20 },
  reportsPerHour: 5,
  suspensionDays: [1, 7, 30],
  timeZone: "Europe/Berlin",
};

const config = Core.config(RESOURCE, DEFAULTS);

function number(value, fallback) {
  return Number(value) > 0 ? Number(value) : fallback;
}

function whole(value, fallback) {
  return Number.isInteger(value) && value > 0 ? value : fallback;
}

function fromZero(value, fallback) {
  return Number.isInteger(value) && value >= 0 ? value : fallback;
}

function perKind(name, read) {
  return {
    letter: read(config[name]?.letter, DEFAULTS[name].letter),
    howler: read(config[name]?.howler, DEFAULTS[name].howler),
  };
}

function readDays(value) {
  const days = (Array.isArray(value) ? value : []).filter((day) => Number.isInteger(day) && day > 0).slice(0, 4);
  return days.length ? days : DEFAULTS.suspensionDays;
}

function readTimeZone(value) {
  try {
    return new Intl.DateTimeFormat("en", { timeZone: value }).resolvedOptions().timeZone;
  } catch {
    return DEFAULTS.timeZone;
  }
}

const flight = perKind("flightMin", number);
const mailbox = whole(config.mailbox, DEFAULTS.mailbox);

module.exports = {
  RESOURCE,
  SECOND_MS,
  MINUTE_MS,
  HOUR_MS,
  DAY_MS,
  KINDS: ["letter", "howler"],
  flight: { letter: flight.letter * MINUTE_MS, howler: flight.howler * MINUTE_MS },
  postage: perKind("postage", fromZero),
  length: perKind("length", (value, fallback) => Math.min(whole(value, fallback), BODY_LIMIT)),
  perHour: whole(config.perHour, DEFAULTS.perHour),
  perRecipientHour: whole(config.perRecipientHour, DEFAULTS.perRecipientHour),
  howlerCooldown: number(config.howlerCooldownMin, DEFAULTS.howlerCooldownMin) * MINUTE_MS,
  mailbox,
  kept: Math.min(whole(config.kept, DEFAULTS.kept), mailbox),
  readTime: number(config.readDays, DEFAULTS.readDays) * DAY_MS,
  unreadTime: number(config.unreadDays, DEFAULTS.unreadDays) * DAY_MS,
  howlerWait: number(config.howler?.waitS, DEFAULTS.howler.waitS) * SECOND_MS,
  howlerRadius: number(config.howler?.radiusM, DEFAULTS.howler.radiusM) * CM_PER_METRE,
  howlerVoice: VOICES.includes(config.howler?.voice) ? config.howler.voice : undefined,
  owl: config.owl?.species ? { species: String(config.owl.species) } : null,
  owlTime: number(config.owl?.seconds, DEFAULTS.owl.seconds) * SECOND_MS,
  reportsPerHour: whole(config.reportsPerHour, DEFAULTS.reportsPerHour),
  suspensionDays: readDays(config.suspensionDays),
  timeZone: readTimeZone(config.timeZone),
};
