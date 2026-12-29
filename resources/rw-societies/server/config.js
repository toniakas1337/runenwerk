// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;

const RESOURCE = "rw-societies";
const CM_PER_METRE = 100;
const SECOND_MS = 1000;
const MINUTE_MS = 60000;
const LIGHTINGS = ["Default", "Potnr", "Hbgst", "Mzoo", "Dwiz"];
const DEFAULTS = {
  blockedWords: [],
  keepDays: 180,
  permissions: { see: "audit", act: "warn", visit: "travel" },
  founding: { founders: 3, distanceM: 4, fee: 25, takesAccount: true, perCharacter: 2, answerSeconds: 45 },
  members: { max: 20, inviteDistanceM: 4, pauseMinutes: 10, leaderAwayDays: 30, abandonedDays: 120 },
  ranks: { notice: 2, invite: 3, expel: 3, password: 3, light: 3, entrance: 4, ranks: 4 },
  notices: { max: 12, length: 400, keepDays: 60, pauseSeconds: 30 },
  entrance: { castleRegions: ["Hogwarts"], castlePrefixes: ["HOG_"], moveDays: 7, showM: 10, reachM: 2.5, lookSeconds: 1.5, signCm: 45, aheadCm: 30 },
  room: { expansions: 0, dressing: 1, lighting: "Default", peace: true, guestSeconds: 20, fightPauseSeconds: 30, fallback: "FT_HW_GreatHall" },
  knock: { answerSeconds: 30, attempts: 5, minutes: 10 },
  sign: { distanceM: 12, seconds: 6, pauseSeconds: 8 },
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

function isWord(value) {
  return typeof value === "string" && value !== "";
}

function isWordList(value) {
  return Array.isArray(value) && value.every(isWord);
}

function lowerCase(list) {
  return list.map((entry) => entry.toLowerCase());
}

function readAll(section, isValid) {
  return Object.fromEntries(Object.keys(DEFAULTS[section]).map((name) => [name, read(section, name, isValid)]));
}

module.exports = {
  RESOURCE,
  LIGHTINGS,
  blockedWords: lowerCase(pick(settings.blockedWords, DEFAULTS.blockedWords, "blockedWords", isWordList)),
  keepDays: pick(settings.keepDays, DEFAULTS.keepDays, "keepDays", whole(1, 3650)),
  permissions: readAll("permissions", isWord),
  founding: {
    founders: read("founding", "founders", whole(1, 7)),
    distance: read("founding", "distanceM", number(1, 20)) * CM_PER_METRE,
    fee: read("founding", "fee", whole(0, 100000)),
    takesAccount: read("founding", "takesAccount", isBoolean),
    perCharacter: read("founding", "perCharacter", whole(1, 5)),
    answerMs: read("founding", "answerSeconds", number(5, 300)) * SECOND_MS,
  },
  members: {
    max: read("members", "max", whole(2, 60)),
    inviteDistance: read("members", "inviteDistanceM", number(1, 20)) * CM_PER_METRE,
    pauseMs: read("members", "pauseMinutes", number(0, 1440)) * MINUTE_MS,
    leaderAwayDays: read("members", "leaderAwayDays", whole(0, 3650)),
    abandonedDays: read("members", "abandonedDays", whole(0, 3650)),
  },
  ranks: readAll("ranks", whole(1, 4)),
  notices: {
    max: read("notices", "max", whole(1, 40)),
    length: read("notices", "length", whole(40, 1000)),
    keepDays: read("notices", "keepDays", whole(1, 3650)),
    pauseMs: read("notices", "pauseSeconds", number(0, 3600)) * SECOND_MS,
  },
  entrance: {
    regions: lowerCase(read("entrance", "castleRegions", isWordList)),
    prefixes: lowerCase(read("entrance", "castlePrefixes", isWordList)),
    moveDays: read("entrance", "moveDays", number(0, 365)),
    show: read("entrance", "showM", number(2, 50)) * CM_PER_METRE,
    reach: read("entrance", "reachM", number(1, 10)) * CM_PER_METRE,
    lookMs: read("entrance", "lookSeconds", number(0.5, 10)) * SECOND_MS,
    signCm: read("entrance", "signCm", number(10, 300)),
    aheadCm: read("entrance", "aheadCm", number(0, 200)),
  },
  room: {
    expansions: read("room", "expansions", whole(0, 3)),
    dressing: read("room", "dressing", whole(1, 4)),
    lighting: read("room", "lighting", (value) => LIGHTINGS.includes(value)),
    isPeaceful: read("room", "peace", isBoolean),
    guestMs: read("room", "guestSeconds", number(1, 600)) * SECOND_MS,
    fightPauseMs: read("room", "fightPauseSeconds", number(0, 600)) * SECOND_MS,
    fallback: read("room", "fallback", isWord),
  },
  knock: {
    answerMs: read("knock", "answerSeconds", number(5, 300)) * SECOND_MS,
    attempts: read("knock", "attempts", whole(1, 100)),
    windowMs: read("knock", "minutes", number(1, 1440)) * MINUTE_MS,
  },
  sign: {
    distance: read("sign", "distanceM", number(1, 50)) * CM_PER_METRE,
    showMs: read("sign", "seconds", number(1, 30)) * SECOND_MS,
    pauseMs: read("sign", "pauseSeconds", number(1, 600)) * SECOND_MS,
  },
};
