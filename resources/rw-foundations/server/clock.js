// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const REAL_SCALE = 1 / 60;
const SCALE_SLACK = 0.001;
const TICK_MS = 20_000;
const DRIFT_S = 45;
const DAY_S = 86_400;
const MINUTE_MS = 60_000;
const WINTER = 3;
const SPRING = 0;
const SUMMER = 1;
const AUTUMN = 2;
const SEASONS = [WINTER, WINTER, SPRING, SPRING, SPRING, SUMMER, SUMMER, SUMMER, AUTUMN, AUTUMN, AUTUMN, WINTER];
const FEASTS = [
  { decor: "christmas", from: [12, 1], to: [12, 31] },
  { decor: "christmas", from: [1, 1], to: [1, 6] },
  { decor: "halloween", from: [10, 24], to: [11, 1] },
];

let holdMs = 0;
let heldUntil = 0;
let timer = null;
let followsCalendar = false;

function secondsOfDay(hour, minute, second) {
  return hour * 3600 + minute * 60 + second;
}

function driftSeconds(now) {
  const real = secondsOfDay(now.getHours(), now.getMinutes(), now.getSeconds());
  const world = secondsOfDay(World.hour, World.minute, World.second);
  const apart = Math.abs(real - world);
  return Math.min(apart, DAY_S - apart);
}

function slowDown() {
  if (Math.abs(World.timeScale - REAL_SCALE) <= SCALE_SLACK) return;
  if (!World.setTimeScale(REAL_SCALE)) World.setTimeScale(0);
}

function isWithin(month, day, { from, to }) {
  const date = month * 100 + day;
  return date >= from[0] * 100 + from[1] && date <= to[0] * 100 + to[1];
}

function decorOn(month, day) {
  return FEASTS.find((feast) => isWithin(month, day, feast))?.decor ?? "none";
}

function turnCalendar(now) {
  const day = now.getDate();
  const month = now.getMonth() + 1;
  const season = SEASONS[now.getMonth()];
  const decor = decorOn(month, day);
  if (World.day !== day || World.month !== month) World.setDate(day, month);
  if (World.season !== season) World.setSeason(season);
  if (World.decor !== decor) World.setDecor(decor);
}

function sync() {
  if (Date.now() < heldUntil) return;
  const now = new Date();
  slowDown();
  if (driftSeconds(now) > DRIFT_S) World.setTime(now.getHours(), now.getMinutes(), now.getSeconds());
  if (followsCalendar) turnCalendar(now);
}

function start({ mode, holdMin, calendar }) {
  if (mode !== "real" || timer) return false;
  followsCalendar = calendar !== false;
  holdMs = Math.max(0, Number(holdMin) || 0) * MINUTE_MS;
  timer = setInterval(sync, TICK_MS);
  sync();
  return true;
}

function stop() {
  clearInterval(timer);
  timer = null;
}

function hold() {
  if (timer) heldUntil = Date.now() + holdMs;
}

function release() {
  heldUntil = 0;
  if (timer) sync();
}

module.exports = { start, stop, hold, release, sync };
