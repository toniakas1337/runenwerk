// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const DEFAULTS = require("./defaults.js");

const RESOURCE = "rw-library";
const CM_PER_METRE = 100;
const SECOND_MS = 1000;
const MINUTE_MS = 60000;
const HOUR_MS = 3600000;
const UNFORGIVABLE_STEP = 4;
const KINDS = ["open", "forbidden"];
const CLOCKS = ["real", "world"];
const SCHOOL_BOOKS = ["own", "upTo", "off"];
const TIME = /^([01]?\d|2[0-3]):([0-5]\d)$/;
const BOOK_ID = /^[a-z0-9_-]{1,40}$/;
const PAGES_MAX = 12;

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

function isName(value) {
  return isText(value) && value !== "";
}

function isTextList(value) {
  return Array.isArray(value) && value.every(isText);
}

function minutes(name) {
  const [, hour, minute] = TIME.exec(read("night", name, (value) => isText(value) && TIME.test(value)));
  return Number(hour) * 60 + Number(minute);
}

function readStep(step) {
  const own = settings.steps?.[step];
  const fallback = DEFAULTS.steps[step];
  const value = (name, isValid) => pick(own?.[name], fallback[name], `steps.${step}.${name}`, isValid);
  return {
    sittings: value("sittings", whole(1, 60)),
    calmMs: value("seconds", number(5, 1800)) * SECOND_MS,
    beats: value("beats", whole(1, 20)),
    runes: value("runes", whole(2, 6)),
    snapMs: value("snapMs", whole(150, 2000)),
  };
}

function isUsable([id, book]) {
  const isKnownStep = book?.kind !== "forbidden" || Boolean(DEFAULTS.steps[book.step]);
  const isUsableBook = BOOK_ID.test(id) && KINDS.includes(book?.kind) && isKnownStep;
  if (!isUsableBook) console.warn(`[${RESOURCE}] The book ${id} in the settings is not usable and stays out.`);
  return isUsableBook;
}

function readBook([id, book]) {
  const isForbidden = book.kind === "forbidden";
  const sittings = whole(1, 60)(book.sittings) ? book.sittings : steps[book.step]?.sittings;
  return {
    id,
    kind: book.kind,
    step: isForbidden ? Number(book.step) : 0,
    spell: isForbidden && isText(book.spell) ? book.spell : "",
    topic: isForbidden && isText(book.topic) ? book.topic : "",
    sittings: isForbidden ? sittings : 1,
    isEnabled: book.isEnabled !== false,
    name: isText(book.name) ? book.name : "",
    about: isText(book.about) ? book.about : "",
    pages: isTextList(book.pages) ? book.pages.slice(0, PAGES_MAX) : [],
  };
}

const steps = Object.fromEntries(Object.keys(DEFAULTS.steps).map((step) => [step, readStep(step)]));

module.exports = {
  RESOURCE,
  UNFORGIVABLE_STEP,
  hasUnforgivables: settings.unforgivables === true,
  permissions: { shelves: read("permissions", "shelves", isName), traces: read("permissions", "traces", isName) },
  night: { clock: read("night", "clock", (value) => CLOCKS.includes(value)), from: minutes("start"), to: minutes("end") },
  shelves: {
    limit: read("shelves", "limit", whole(0, 500)),
    reach: read("shelves", "reachM", number(1, 20)) * CM_PER_METRE,
    maxBooks: read("shelves", "maxBooks", whole(1, 16)),
    hasMarker: read("shelves", "mapMarker", isBoolean),
    lyingMs: read("shelves", "lyingMinutes", number(0, 1440)) * MINUTE_MS,
  },
  reading: {
    perNight: read("reading", "perNight", whole(1, 50)),
    restMs: read("reading", "restHours", number(0, 720)) * HOUR_MS,
    isStepByStep: read("reading", "stepByStep", isBoolean),
    plainMs: read("reading", "plainSeconds", number(0, 600)) * SECOND_MS,
  },
  longBooks: {
    schoolBooks: read("longBooks", "schoolBooks", (value) => SCHOOL_BOOKS.includes(value)),
    wordsPerMinute: read("longBooks", "wordsPerMinute", number(50, 5000)),
    leastMs: read("longBooks", "leastSeconds", number(0, 600)) * SECOND_MS,
  },
  trial: {
    maxMisses: read("trial", "maxMisses", whole(0, 20)),
    holdMs: read("trial", "holdSeconds", number(0.5, 15)) * SECOND_MS,
    whisperMs: read("trial", "whisperSeconds", number(2, 60)) * SECOND_MS,
    graceMs: read("trial", "graceMs", whole(0, 5000)),
  },
  steps,
  noise: {
    radius: read("noise", "radiusM", number(0, 200)) * CM_PER_METRE,
    height: read("noise", "heightM", number(0, 200)) * CM_PER_METRE,
    pauseMs: read("noise", "pauseSeconds", number(0, 3600)) * SECOND_MS,
    tellsCatchers: read("noise", "tellsCatchers", isBoolean),
    groups: read("noise", "groups", isTextList),
    jobs: read("noise", "jobs", isTextList),
  },
  traceEntries: read("traces", "entries", whole(1, 500)),
  books: Object.entries(settings.books ?? {}).filter(isUsable).map(readBook),
};
