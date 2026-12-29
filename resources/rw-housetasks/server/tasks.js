// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { RESOURCE, draw, share, tasks, defaultTasks } = require("./config.js");
const { Locale, clean } = require("./base.js");
const { DEEDS } = require("./deeds.js");
const Heard = require("./heard.js");

const ID = /^[a-z0-9][a-z0-9_-]{0,47}$/;
const TITLE_MAX = 60;
const TEXT_MAX = 200;
const GOAL_MAX = 200;
const PER_DAY_MAX = 200;
const OPEN = "open";
const RECENT = "recent";
const QUIET = "quiet";
const AWAITED = "awaited";
const MISSING = "missing";

function isObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function isWords(value, max) {
  return typeof value === "string" && clean(value).length > 0 && clean(value).length <= max;
}

function isUsable(id, raw) {
  if (!ID.test(id) || !isObject(raw) || !Object.hasOwn(DEEDS, raw.counts)) return false;
  if (!(raw.goal > 0 && raw.goal <= GOAL_MAX) || !Number.isInteger(raw.perDay) || raw.perDay < 1 || raw.perDay > PER_DAY_MAX) return false;
  const isKnown = Object.hasOwn(defaultTasks, id);
  if (!(isWords(raw.name, TITLE_MAX) || (isKnown && raw.name === undefined))) return false;
  if (!(isWords(raw.text, TEXT_MAX) || (isKnown && raw.text === undefined))) return false;
  const only = raw.only ?? {};
  return isObject(only) && Object.entries(only).every(([field, values]) => DEEDS[raw.counts].fields.includes(field) && Array.isArray(values));
}

function shape([id, { counts, goal, perDay, name, text, only }]) {
  return {
    id,
    counts,
    goal,
    perDay,
    perWeek: Math.ceil(goal * share.perWeek),
    name: clean(name),
    text: clean(text),
    only: Object.fromEntries(Object.entries(only ?? {}).map(([field, values]) => [field, values.map(String)])),
  };
}

function readAll() {
  if (!isObject(tasks)) {
    console.warn(`[${RESOURCE}] The setting tasks is not usable, the defaults apply.`);
    return Object.entries(defaultTasks).map(shape);
  }
  const wanted = Object.entries(tasks).filter(([, raw]) => raw !== false && raw !== null);
  for (const [id, raw] of wanted) if (!isUsable(id, raw)) console.warn(`[${RESOURCE}] The task ${id} is not usable and stays out.`);
  return wanted.filter(([id, raw]) => isUsable(id, raw)).map(shape);
}

const catalogue = readAll();

function titleOf({ id, name }) {
  return name || Locale.text(`page.tasks.${id}.title`);
}

function textOf({ id, text }) {
  return text || Locale.text(`page.tasks.${id}.text`);
}

function fits({ only }, data) {
  return Object.entries(only).every(([field, values]) => values.includes(String(data[field])));
}

function stateOf(task, running, recent, now) {
  const deed = DEEDS[task.counts];
  const heardAt = Heard.lastOf(task.counts);
  if (!running.has(deed.module)) return MISSING;
  if (deed.isAwaited && !heardAt) return AWAITED;
  if (now - heardAt > draw.seenTime) return QUIET;
  return recent.some(({ id }) => id === task.id) || recent[0]?.counts === task.counts ? RECENT : OPEN;
}

function list(recent, now) {
  const running = new Set(Core.modules().map(({ name }) => name));
  return catalogue.map((task) => ({ task, state: stateOf(task, running, recent, now) }));
}

function isPickable({ state }) {
  return state === OPEN || state === RECENT || state === QUIET;
}

function pick(states, last) {
  const isLast = ({ task }) => task.id === last?.id;
  const isSimple = ({ task, state }) => isPickable({ state }) && DEEDS[task.counts].needsNoPlace === true;
  const tiers = [
    (entry) => entry.state === OPEN,
    (entry) => entry.state === RECENT && !isLast(entry),
    (entry) => isSimple(entry) && !isLast(entry),
    (entry) => entry.state === RECENT || isSimple(entry),
  ];
  const pool = tiers.map((tier) => states.filter(tier)).find((entries) => entries.length) ?? [];
  return pool[Math.floor(Math.random() * pool.length)]?.task ?? null;
}

module.exports = { list, pick, isPickable, titleOf, textOf, fits, count: catalogue.length };
