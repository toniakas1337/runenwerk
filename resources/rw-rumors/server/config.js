// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;

const RESOURCE = "rw-rumors";
const CM_PER_METRE = 100;
const PERCENT = 100;
const SECOND_MS = 1000;
const MINUTE_MS = 60000;
const HOUR_MS = 3600000;
const DAY_MS = 86400000;
const DEFAULTS = {
  permissions: { texts: "letters", boards: "world" },
  length: { note: 280, notice: 400, title: 40, rumor: 140, reason: 160 },
  notes: {
    perDay: 6,
    carried: 8,
    lying: 3,
    lieDays: 3,
    keepDays: 14,
    reachM: 1.5,
    perPlace: 4,
    placeM: 4,
    boardGapM: 3,
    doorM: 1.6,
    doorReachM: 1,
    worldMax: 80,
    model: "",
  },
  slip: { perDay: 5, perPersonDay: 2, reachM: 2.5, delayFromSeconds: 20, delayToSeconds: 90, noticePercent: 15 },
  boards: {
    limit: 12,
    reachM: 3,
    sheets: 16,
    perCharacter: 2,
    perDay: 3,
    days: 7,
    scrapHours: 12,
    mapMarker: false,
    model: "/Game/Gameplay/Stations/Interaction/MailInteraction/Props/SM_HGW_BulletinBrd.SM_HGW_BulletinBrd",
    wardens: { groups: ["teacher", "prefect"], jobs: ["caretaker"], onlyOnDuty: true },
  },
  talk: {
    startsPerDay: 2,
    alive: 2,
    tellsPerDay: 6,
    tellsPerRumor: 2,
    lifeDays: 3,
    placeHours: 6,
    reachM: 7,
    heightM: 2.5,
    seconds: 15,
    apartM: 25,
    pauseMinutes: 3,
    heardPerDay: 15,
    lossPerTelling: 8,
    lossByAge: 25,
    lossMax: 50,
    famousAt: 15,
  },
  reports: { perHour: 5, hideAt: 3 },
  suspensionDays: [1, 7, 30],
  blockedWords: [],
  blockLinks: true,
  keepDays: 90,
  chronicle: true,
};

const settings = Core.config(RESOURCE, DEFAULTS);

function pick(value, fallback, name, isValid) {
  if (isValid(value)) return value;
  console.warn(`[${RESOURCE}] The setting ${name} is not usable, the default applies.`);
  return fallback;
}

function top(name, isValid) {
  return pick(settings[name], DEFAULTS[name], name, isValid);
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

function isTextList(value) {
  return Array.isArray(value) && value.every((entry) => isText(entry) && entry.trim() !== "");
}

function isDayList(value) {
  return Array.isArray(value) && value.length > 0 && value.length <= 4 && value.every(whole(1, 3650));
}

function readWardens() {
  const own = settings.boards?.wardens;
  const preset = DEFAULTS.boards.wardens;
  return {
    groups: pick(own?.groups, preset.groups, "boards.wardens.groups", isTextList),
    jobs: pick(own?.jobs, preset.jobs, "boards.wardens.jobs", isTextList),
    onlyOnDuty: pick(own?.onlyOnDuty, preset.onlyOnDuty, "boards.wardens.onlyOnDuty", isBoolean),
  };
}

const metres = (section, name, from, to) => read(section, name, number(from, to)) * CM_PER_METRE;
const amount = (section, name, from = 0, to = 1000) => read(section, name, whole(from, to));
const share = (name) => amount("talk", name, 0, 90) / PERCENT;

const delayFrom = read("slip", "delayFromSeconds", number(0, 3600)) * SECOND_MS;

module.exports = {
  RESOURCE,
  SECOND_MS,
  MINUTE_MS,
  HOUR_MS,
  DAY_MS,
  permissions: { texts: read("permissions", "texts", isText), boards: read("permissions", "boards", isText) },
  length: {
    note: amount("length", "note", 20, 1000),
    notice: amount("length", "notice", 20, 1000),
    title: amount("length", "title", 5, 60),
    rumor: amount("length", "rumor", 20, 240),
    reason: amount("length", "reason", 20, 240),
  },
  notes: {
    perDay: amount("notes", "perDay"),
    carried: amount("notes", "carried", 1, 50),
    lying: amount("notes", "lying"),
    lieMs: read("notes", "lieDays", number(0.01, 365)) * DAY_MS,
    keepMs: read("notes", "keepDays", number(0.01, 365)) * DAY_MS,
    reach: metres("notes", "reachM", 0.5, 10),
    perPlace: amount("notes", "perPlace", 1, 50),
    placeRadius: metres("notes", "placeM", 0, 50),
    boardGap: metres("notes", "boardGapM", 0, 50),
    door: metres("notes", "doorM", 0.5, 5),
    doorReach: metres("notes", "doorReachM", 0.5, 5),
    worldMax: amount("notes", "worldMax", 1, 500),
    model: read("notes", "model", isText),
  },
  slip: {
    perDay: amount("slip", "perDay"),
    perPerson: amount("slip", "perPersonDay"),
    reach: metres("slip", "reachM", 0.5, 20),
    delayFrom,
    delayTo: Math.max(delayFrom, read("slip", "delayToSeconds", number(0, 3600)) * SECOND_MS),
    noticeChance: amount("slip", "noticePercent", 0, 100) / PERCENT,
  },
  boards: {
    limit: amount("boards", "limit", 0, 100),
    reach: metres("boards", "reachM", 1, 20),
    sheets: amount("boards", "sheets", 1, 40),
    perCharacter: amount("boards", "perCharacter"),
    perDay: amount("boards", "perDay"),
    hangMs: read("boards", "days", number(0.01, 365)) * DAY_MS,
    scrapMs: read("boards", "scrapHours", number(0, 720)) * HOUR_MS,
    hasMarker: read("boards", "mapMarker", isBoolean),
    model: read("boards", "model", isText),
    wardens: readWardens(),
  },
  talk: {
    startsPerDay: amount("talk", "startsPerDay"),
    alive: amount("talk", "alive"),
    tellsPerDay: amount("talk", "tellsPerDay"),
    tellsPerRumor: amount("talk", "tellsPerRumor"),
    lifeMs: read("talk", "lifeDays", number(0.01, 60)) * DAY_MS,
    placeMs: read("talk", "placeHours", number(0.01, 720)) * HOUR_MS,
    reach: metres("talk", "reachM", 1, 50),
    height: metres("talk", "heightM", 0.5, 50),
    lingerMs: read("talk", "seconds", number(0, 600)) * SECOND_MS,
    apart: metres("talk", "apartM", 0, 1000),
    pauseMs: read("talk", "pauseMinutes", number(0, 1440)) * MINUTE_MS,
    heardPerDay: amount("talk", "heardPerDay"),
    lossPerTelling: share("lossPerTelling"),
    lossByAge: share("lossByAge"),
    lossMax: share("lossMax"),
    famousAt: amount("talk", "famousAt", 0, 10000),
  },
  reports: { perHour: amount("reports", "perHour"), hideAt: amount("reports", "hideAt") },
  suspensionDays: top("suspensionDays", isDayList),
  blockedWords: top("blockedWords", isTextList),
  blocksLinks: top("blockLinks", isBoolean),
  keepMs: top("keepDays", whole(1, 3650)) * DAY_MS,
  hasChronicle: top("chronicle", isBoolean),
};
