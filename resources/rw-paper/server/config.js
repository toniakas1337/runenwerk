// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;

const RESOURCE = "rw-paper";
const CM_PER_METRE = 100;
const HOUR_MS = 3600000;
const DAY_MS = 86400000;
const SECTION_ID = /^[a-z][a-z0-9_-]{0,31}$/;
const DEFAULTS = {
  name: "",
  motto: "",
  yearsBack: 135,
  isShownOutside: false,
  permissions: { chief: "school", texts: "letters", stands: "world" },
  sections: ["news", "sport", "gossip", "opinion", "stories", "notices"],
  article: { headlineMin: 4, headlineMax: 90, bodyMin: 120, bodyMax: 6000, openMax: 5, perDay: 3 },
  penName: { isAllowed: true, max: 32, editorsSeeAuthor: false },
  blocked: [],
  office: { editorsMax: 4, chiefAcceptsOwn: true, remarkMax: 400, deputyAfterDays: 7, reportAfterDays: 21 },
  issue: { articlesMin: 2, articlesMax: 10, hoursBetween: 20 },
  fee: { amount: 5, articlesPerAuthor: 1 },
  notice: { maxAgeDays: 14 },
  reports: { perHour: 5 },
  stands: { limit: 12, reachMetres: 2.5, mapMarker: true },
  nearMetres: 10,
  keepDays: 180,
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

function readSection(raw) {
  const id = isText(raw) ? raw : raw?.id;
  if (isText(id) && SECTION_ID.test(id)) return { id, name: isText(raw?.name) ? raw.name.trim() : "" };
  console.warn(`[${RESOURCE}] A section needs an id in small letters, ${JSON.stringify(raw)} is left out`);
  return null;
}

function readSections() {
  const wanted = Array.isArray(settings.sections) ? settings.sections : DEFAULTS.sections;
  const found = wanted.map(readSection).filter(Boolean);
  return found.length ? found : DEFAULTS.sections.map(readSection);
}

const headlineMin = read("article", "headlineMin", whole(1, 40));
const bodyMin = read("article", "bodyMin", whole(1, 2000));
const articlesMin = read("issue", "articlesMin", whole(1, 20));

module.exports = {
  RESOURCE,
  DAY_MS,
  name: pick(settings.name, DEFAULTS.name, "name", isText).trim().slice(0, 40),
  motto: pick(settings.motto, DEFAULTS.motto, "motto", isText).trim().slice(0, 120),
  yearsBack: pick(settings.yearsBack, DEFAULTS.yearsBack, "yearsBack", whole(0, 2000)),
  isShownOutside: pick(settings.isShownOutside, DEFAULTS.isShownOutside, "isShownOutside", isBoolean),
  permissions: {
    chief: read("permissions", "chief", isFilled),
    texts: read("permissions", "texts", isFilled),
    stands: read("permissions", "stands", isFilled),
  },
  sections: readSections(),
  article: {
    headlineMin,
    headlineMax: Math.max(headlineMin, read("article", "headlineMax", whole(10, 150))),
    bodyMin,
    bodyMax: Math.max(bodyMin, read("article", "bodyMax", whole(200, 12000))),
    openMax: read("article", "openMax", whole(1, 30)),
    perDay: read("article", "perDay", whole(1, 100)),
  },
  penName: {
    isAllowed: read("penName", "isAllowed", isBoolean),
    max: read("penName", "max", whole(3, 60)),
    editorsSeeAuthor: read("penName", "editorsSeeAuthor", isBoolean),
  },
  blocked: pick(settings.blocked, DEFAULTS.blocked, "blocked", (value) => Array.isArray(value) && value.every(isText)),
  office: {
    editorsMax: read("office", "editorsMax", whole(0, 30)),
    chiefAcceptsOwn: read("office", "chiefAcceptsOwn", isBoolean),
    remarkMax: read("office", "remarkMax", whole(40, 800)),
    deputyAfterDays: read("office", "deputyAfterDays", number(0, 365)),
    reportAfterDays: read("office", "reportAfterDays", number(1, 365)),
  },
  issue: {
    articlesMin,
    articlesMax: Math.max(articlesMin, read("issue", "articlesMax", whole(1, 20))),
    pauseMs: read("issue", "hoursBetween", number(0, 2000)) * HOUR_MS,
  },
  fee: { amount: read("fee", "amount", whole(0, 100000)), articlesPerAuthor: read("fee", "articlesPerAuthor", whole(0, 20)) },
  noticeMs: read("notice", "maxAgeDays", number(0, 365)) * DAY_MS,
  reportsPerHour: read("reports", "perHour", whole(1, 100)),
  stands: {
    limit: read("stands", "limit", whole(0, 100)),
    reach: read("stands", "reachMetres", number(1, 20)) * CM_PER_METRE,
    hasMarker: read("stands", "mapMarker", isBoolean),
  },
  near: pick(settings.nearMetres, DEFAULTS.nearMetres, "nearMetres", number(1, 100)) * CM_PER_METRE,
  keepMs: pick(settings.keepDays, DEFAULTS.keepDays, "keepDays", number(1, 3650)) * DAY_MS,
};
