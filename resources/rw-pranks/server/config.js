// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const DEFAULTS = require("./defaults.js");

const RESOURCE = "rw-pranks";
const CM_PER_METRE = 100;
const SECOND_MS = 1000;
const MINUTE_MS = 60000;
const HOUR_MS = 3600000;
const RANKS = DEFAULTS.reputation.ranks.length;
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

function isText(value) {
  return typeof value === "string";
}

function isWords(value) {
  return Array.isArray(value) && value.every(isText);
}

function isSteps(value) {
  return Array.isArray(value) && value.every(int(0, 100));
}

function isRanks(value) {
  return Array.isArray(value) && value.length === RANKS && value[0] === 0 && value.every((step, n) => int(0, 100000)(step) && (n === 0 || step > value[n - 1]));
}

function words(section, name) {
  return read(section, name, isWords).map((word) => word.trim().toLowerCase()).filter(Boolean);
}

function metres(section, name, from, to) {
  return read(section, name, number(from, to)) * CM_PER_METRE;
}

module.exports = {
  RESOURCE,
  CM_PER_METRE,
  SECOND_MS,
  MINUTE_MS,
  HOUR_MS,
  goods: settings.goods,
  carried: { weight: read("carried", "weight", number(0, 100)), maxStack: read("carried", "maxStack", int(1, 999)) },
  throwing: { ability: read("throwing", "ability", isText) },
  traps: {
    arm: read("traps", "armS", number(1, 60)) * SECOND_MS,
    last: read("traps", "lastMin", number(0.5, 60)) * MINUTE_MS,
    perCharacter: read("traps", "perCharacter", int(1, 20)),
    perArea: read("traps", "perArea", int(1, 50)),
    area: metres("traps", "areaM", 1, 200),
    total: read("traps", "total", int(1, 500)),
  },
  rules: {
    pause: read("rules", "pauseS", number(0, 3600)) * SECOND_MS,
    victimPause: read("rules", "victimPauseMin", number(1, 1440)) * MINUTE_MS,
    samePairPerDay: read("rules", "samePairPerDay", int(1, 20)),
    maxVictims: read("rules", "maxVictims", int(1, 50)),
    aim: read("rules", "aimDegrees", number(5, 180)),
    fightPause: read("rules", "fightPauseS", number(0, 600)) * SECOND_MS,
    inClass: read("rules", "inClass", isBoolean),
    groups: words("rules", "groups"),
    regions: words("rules", "regions"),
    quiet: metres("rules", "quietM", 1, 200),
  },
  catching: {
    redHanded: read("catching", "redHandedS", number(5, 1800)) * SECOND_MS,
    radius: metres("catching", "radiusM", 1, 30),
    height: metres("catching", "heightM", 0.5, 30),
    view: read("catching", "viewDegrees", number(5, 180)),
    missPause: read("catching", "missPauseS", number(0, 600)) * SECOND_MS,
    notice: metres("catching", "noticeM", 1, 100),
  },
  catchers: { groups: words("catchers", "groups"), jobs: words("catchers", "jobs"), onlyOnDuty: read("catchers", "onlyOnDuty", isBoolean) },
  points: { steps: read("points", "steps", isSteps), perDay: read("points", "perDay", int(0, 1000)) },
  reputation: {
    ranks: read("reputation", "ranks", isRanks),
    perExtraVictim: read("reputation", "perExtraVictim", int(0, 100)),
    extraMax: read("reputation", "extraMax", int(0, 100)),
    perDay: read("reputation", "perDay", int(0, 10000)),
    loss: read("reputation", "loss", int(0, 1000)),
    days: read("reputation", "days", int(1, 3650)),
  },
  fame: { rows: read("fame", "rows", int(1, 50)), fromRank: read("fame", "fromRank", int(1, RANKS)), showsNames: read("fame", "showsNames", isBoolean) },
  detention: {
    cups: read("detention", "cups", int(1, 10)),
    cup: read("detention", "cupS", number(1, 60)) * SECOND_MS,
    lapse: read("detention", "lapseHours", number(0.1, 1000)) * HOUR_MS,
    withoutPlace: read("detention", "withoutPlaceMin", number(0, 1440)) * MINUTE_MS,
    clip: read("detention", "clip", isText),
  },
  spots: { limit: read("spots", "limit", int(1, 200)), reach: metres("spots", "reachM", 1, 20), hasMarkers: read("spots", "hasMarkers", isBoolean) },
  record: { entries: read("record", "entries", int(1, 200)), keepHitsDays: read("record", "keepHitsDays", int(1, 3650)) },
  staff: { permission: read("staff", "permission", isText), clear: metres("staff", "clearM", 1, 500) },
};
