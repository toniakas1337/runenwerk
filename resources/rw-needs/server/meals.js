// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const Config = require("./defaults.js");
const Values = require("./values.js");
const Tables = require("./tables.js");
const { report, inform, locate } = require("./util.js");

const { RESOURCE, FULL, MINUTE_MS } = Config;
const DAYS = [-1, 0, 1];
const GAME = "game";
const FRESH = 2 * MINUTE_MS;

const Locale = Core.locale(RESOURCE);
const names = Locale.table("meals.");

let current = null;
let laid = "";

function twoDigits(number) {
  return String(number).padStart(2, "0");
}

function clock(at) {
  const time = new Date(at);
  return `${twoDigits(time.getHours())}:${twoDigits(time.getMinutes())}`;
}

function onDay(now, shift) {
  const day = new Date(now);
  return Config.meals.map((meal) => {
    const start = new Date(day.getFullYear(), day.getMonth(), day.getDate() + shift, 0, meal.minute).getTime();
    return {
      id: meal.id,
      name: meal.name || names[meal.id] || meal.id,
      visual: meal.visual,
      start,
      end: start + Config.mealTime,
      key: `${meal.id}:${start}`,
    };
  });
}

function around(now) {
  return DAYS.flatMap((shift) => onDay(now, shift)).sort((a, b) => a.start - b.start);
}

function lay(visual) {
  if (!visual || visual === laid) return;
  try {
    if (World.setMeal(visual) === false) console.warn(`[${RESOURCE}] The game does not lay the meal ${visual}`);
    laid = visual;
  } catch (err) {
    report(err);
  }
}

function inCastle(player) {
  const here = locate(player);
  if (!here) return false;
  const area = here.area.toLowerCase();
  const region = here.region.toLowerCase();
  const { prefixes, regions, areas } = Config.castle;
  if (areas.includes(area) || regions.includes(region)) return true;
  return prefixes.some((prefix) => region.startsWith(prefix));
}

function call(meal) {
  if (!Tables.count(Tables.HALL)) return;
  const minutes = Math.round((meal.end - Date.now()) / MINUTE_MS);
  const text = Locale.plural("notice.mealStart", minutes);
  for (const player of Values.present()) {
    if (inCastle(player)) inform(player, meal.name, text);
  }
}

function join(player, isQuiet) {
  if (!current) return null;
  const portion = { upTo: FULL, bonus: Config.bonusTime, meal: current.key };
  const view = Values.fill(player, portion, `meal:${current.id}`, true);
  if (view && !isQuiet) inform(player, current.name, Locale.text("notice.served"), "success");
  return view;
}

function tick() {
  const now = Date.now();
  const meal = around(now).find((entry) => entry.start <= now && now < entry.end) ?? null;
  if (meal?.key !== current?.key) {
    current = meal;
    lay(meal ? meal.visual : Config.between || GAME);
    if (meal && now - meal.start < FRESH) call(meal);
  }
  if (!current) return;
  for (const player of Values.present()) {
    if (Values.servedAt(player) !== current.key && Tables.inHall(player)) join(player, false);
  }
}

function describe() {
  const now = Date.now();
  const next = around(now).find((entry) => entry.start > now);
  return {
    running: current ? { name: current.name, time: clock(current.end) } : null,
    next: next ? { name: next.name, time: clock(next.start) } : null,
  };
}

function setUp() {
  lay(Config.between);
  tick();
  const times = Config.meals.map((meal) => `${meal.id} ${twoDigits(Math.floor(meal.minute / 60))}:${twoDigits(meal.minute % 60)}`).join(", ");
  console.info(`[${RESOURCE}] Meals in the Great Hall, server time: ${times || "none"}, each ${Config.mealTime / MINUTE_MS} minutes`);
}

function cleanUp() {
  if (laid) lay(GAME);
}

module.exports = { setUp, tick, join, describe, cleanUp, isRunning: () => Boolean(current) };
