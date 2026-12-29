// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;

const RESOURCE = "rw-curfew";
const CM_PER_METRE = 100;
const SECOND_MS = 1000;
const MINUTE_MS = 60000;
const HOUSES = ["gryffindor", "hufflepuff", "ravenclaw", "slytherin"];
const CLOCKS = ["world", "real"];
const STAFF = ["noclip", "always", "never"];
const SPANS = ["schoolYear", "days"];
const TIME = /^([01]?\d|2[0-3]):([0-5]\d)$/;
const POINTS_MAX = 100;
const DEFAULTS = {
  hours: { clock: "world", start: "22:00", end: "06:00" },
  castle: { prefixes: ["HOG_"], regions: ["Hogwarts"], areas: [] },
  allowed: {
    everyone: ["hospital"],
    houses: { gryffindor: ["gryffindor"], hufflepuff: ["hufflepuff"], ravenclaw: ["ravenclaw"], slytherin: ["slytherin"] },
    spots: [],
  },
  grace: { startS: 60, arrivalS: 60, afterClassS: 120 },
  exempt: { groups: ["teacher", "prefect"], jobs: ["caretaker"], staff: "noclip" },
  catchers: { groups: ["teacher", "prefect"], jobs: ["caretaker"], onlyOnDuty: true },
  catching: { radiusM: 4, heightM: 2, viewDegrees: 60, pauseMin: 10, missPauseS: 8 },
  points: { steps: [5, 10, 15], span: "schoolYear", days: 30, perDay: 30 },
  hint: { isOn: true, radiusM: 10, heightM: 3, pauseS: 120 },
  announce: true,
  record: { entries: 30, nightEntries: 60, lookUpM: 4 },
  tickS: 2,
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

function oneOf(words) {
  return (value) => words.includes(value);
}

function isBoolean(value) {
  return typeof value === "boolean";
}

function isTime(value) {
  return typeof value === "string" && TIME.test(value);
}

function isSteps(value) {
  return Array.isArray(value) && value.every(int(0, POINTS_MAX));
}

function lowerCase(value) {
  return (Array.isArray(value) ? value : []).map((entry) => String(entry).trim().toLowerCase()).filter(Boolean);
}

function minuteOf(time) {
  const [, hour, minute] = TIME.exec(time);
  return Number(hour) * 60 + Number(minute);
}

function readSpot(raw) {
  const isUsable = [raw?.x, raw?.y, raw?.z].every(Number.isFinite) && raw.radiusM > 0 && typeof raw.area === "string";
  if (!isUsable) {
    console.warn(`[${RESOURCE}] A spot in allowed.spots needs area, x, y, z and radiusM, it is left out.`);
    return null;
  }
  const house = String(raw.house ?? "").toLowerCase();
  return { area: raw.area.toLowerCase(), x: raw.x, y: raw.y, z: raw.z, radius: raw.radiusM * CM_PER_METRE, house };
}

const start = read("hours", "start", isTime);
const end = read("hours", "end", isTime);
const lookUpM = read("record", "lookUpM", number(1, 30));

module.exports = {
  RESOURCE,
  HOUSES,
  SECOND_MS,
  hours: { clock: read("hours", "clock", oneOf(CLOCKS)), start, end, from: minuteOf(start), to: minuteOf(end) },
  castle: {
    prefixes: lowerCase(settings.castle?.prefixes),
    regions: lowerCase(settings.castle?.regions),
    areas: lowerCase(settings.castle?.areas),
  },
  allowed: {
    everyone: lowerCase(settings.allowed?.everyone),
    houses: Object.fromEntries(HOUSES.map((house) => [house, lowerCase(settings.allowed?.houses?.[house])])),
    spots: (Array.isArray(settings.allowed?.spots) ? settings.allowed.spots : []).map(readSpot).filter(Boolean),
  },
  grace: {
    start: read("grace", "startS", number(0, 3600)) * SECOND_MS,
    arrival: read("grace", "arrivalS", number(0, 3600)) * SECOND_MS,
    afterClass: read("grace", "afterClassS", number(0, 3600)) * SECOND_MS,
  },
  exempt: {
    groups: lowerCase(settings.exempt?.groups),
    jobs: lowerCase(settings.exempt?.jobs),
    staff: read("exempt", "staff", oneOf(STAFF)),
  },
  catchers: {
    groups: lowerCase(settings.catchers?.groups),
    jobs: lowerCase(settings.catchers?.jobs),
    onlyOnDuty: read("catchers", "onlyOnDuty", isBoolean),
  },
  catching: {
    radius: read("catching", "radiusM", number(1, 30)) * CM_PER_METRE,
    height: read("catching", "heightM", number(0.5, 30)) * CM_PER_METRE,
    view: read("catching", "viewDegrees", number(5, 180)),
    pause: read("catching", "pauseMin", number(0, 1440)) * MINUTE_MS,
    missPause: read("catching", "missPauseS", number(0, 600)) * SECOND_MS,
  },
  points: {
    steps: read("points", "steps", isSteps),
    span: read("points", "span", oneOf(SPANS)),
    days: read("points", "days", int(1, 3650)),
    perDay: read("points", "perDay", int(0, 1000)),
  },
  hint: {
    isOn: read("hint", "isOn", isBoolean),
    radius: read("hint", "radiusM", number(1, 100)) * CM_PER_METRE,
    height: read("hint", "heightM", number(0.5, 100)) * CM_PER_METRE,
    pause: read("hint", "pauseS", number(5, 3600)) * SECOND_MS,
  },
  announces: settings.announce !== false,
  record: {
    entries: read("record", "entries", int(1, 200)),
    nightEntries: read("record", "nightEntries", int(1, 200)),
    metres: lookUpM,
    radius: lookUpM * CM_PER_METRE,
  },
  tick: (number(1, 30)(settings.tickS) ? settings.tickS : DEFAULTS.tickS) * SECOND_MS,
};
