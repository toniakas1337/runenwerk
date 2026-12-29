// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;

const RESOURCE = "rw-club";
const CM_PER_METRE = 100;
const SECOND_MS = 1000;
const MINUTE_MS = 60000;
const HOUR_MS = 3600000;
const DATE = /^\d{4}-\d\d-\d\d$/;
const DEFAULTS = {
  rating: { start: 1000, step: 32, pairPerDay: 3, forfeitS: 20, minDuels: 3 },
  season: { start: "2026-01-05", weeks: 8 },
  board: { rows: 50, bestOfHouse: 5 },
  tournament: {
    radiusM: 30,
    earshotM: 60,
    minPlayers: 3,
    maxPlayers: 16,
    boutsAtOnce: 1,
    boutMin: 8,
    decideMin: 3,
    overtimeMin: 5,
    awayMin: 3,
    maxDraws: 2,
    signupMin: 60,
    resumeMin: 10,
    staleHours: 12,
    tellsEveryone: true,
  },
  rewards: { housePoints: 20, minPlayers: 4 },
  leaders: { permission: "school", group: "teacher" },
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

function isWord(value) {
  return typeof value === "string" && value.length <= 64;
}

function isDate(value) {
  return typeof value === "string" && DATE.test(value) && !Number.isNaN(Date.parse(value));
}

function minutes(name, from, to) {
  return read("tournament", name, number(from, to)) * MINUTE_MS;
}

const metres = read("tournament", "radiusM", number(3, 500));

module.exports = {
  RESOURCE,
  SECOND_MS,
  MINUTE_MS,
  rating: {
    start: read("rating", "start", int(100, 10000)),
    step: read("rating", "step", int(2, 400)),
    pairPerDay: read("rating", "pairPerDay", int(1, 100)),
    forfeitSeconds: read("rating", "forfeitS", int(0, 600)),
    minDuels: read("rating", "minDuels", int(1, 100)),
  },
  season: {
    start: read("season", "start", isDate),
    weeks: read("season", "weeks", int(1, 104)),
  },
  board: {
    rows: read("board", "rows", int(5, 200)),
    bestOfHouse: read("board", "bestOfHouse", int(1, 50)),
  },
  tournament: {
    metres,
    radius: metres * CM_PER_METRE,
    earshot: read("tournament", "earshotM", number(3, 1000)) * CM_PER_METRE,
    minPlayers: read("tournament", "minPlayers", int(2, 16)),
    maxPlayers: read("tournament", "maxPlayers", int(2, 16)),
    boutsAtOnce: read("tournament", "boutsAtOnce", int(1, 8)),
    boutTime: minutes("boutMin", 1, 120),
    decideTime: minutes("decideMin", 0.5, 120),
    overtime: minutes("overtimeMin", 0, 60),
    awayTime: minutes("awayMin", 0.5, 60),
    maxDraws: read("tournament", "maxDraws", int(1, 10)),
    signupTime: minutes("signupMin", 1, 1440),
    resumeTime: minutes("resumeMin", 0, 120),
    staleTime: read("tournament", "staleHours", number(1, 168)) * HOUR_MS,
    tellsEveryone: read("tournament", "tellsEveryone", isBoolean),
  },
  rewards: {
    housePoints: read("rewards", "housePoints", int(0, 1000)),
    minPlayers: read("rewards", "minPlayers", int(2, 16)),
  },
  leaders: {
    permission: read("leaders", "permission", isWord),
    group: read("leaders", "group", isWord),
  },
};
