// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const { RESOURCE, HOUR_MS, draw: rules } = require("./config.js");
const { refuse } = require("./base.js");
const { endFor } = require("./time.js");
const { changed } = require("./signal.js");
const Herald = require("./herald.js");
const Members = require("./members.js");
const Results = require("./results.js");
const Rewards = require("./rewards.js");
const Store = require("./store.js");
const Tasks = require("./tasks.js");

const GOAL_LEAST = 2;

let current = null;
let last = null;
let paidAt = 0;
let isToldEmpty = false;

async function load() {
  current = await Store.running();
  [last = null] = await Store.closed(1);
}

function news() {
  return { week: current, last };
}

async function pay(now) {
  paidAt = now;
  await Rewards.payOpen();
}

async function close(now) {
  const week = current;
  const results = Results.settle(week.houses);
  await Store.close(week.id, results, now);
  current = null;
  last = { ...week, houses: results };
  console.info(`[${RESOURCE}] Week ${week.id} (${week.task.id}) closed: ${results.map(({ house, done, goal, points }) => `${house} ${done}/${goal} +${points}`).join(", ")}`);
  Herald.closed(week, results);
  Rewards.remember(week, results);
  await pay(now);
}

async function states(now) {
  return Tasks.list(await Store.recentTasks(rules.pauseWeeks), now);
}

async function choose(now) {
  const recent = await Store.recentTasks(rules.pauseWeeks);
  return Tasks.pick(Tasks.list(recent, now), recent[0]);
}

function tellEmpty() {
  if (!isToldEmpty) console.warn(`[${RESOURCE}] No task can be drawn, because no module with something to count is running.`);
  isToldEmpty = true;
}

async function begin(task, now) {
  const houses = (await Members.countHeads(now)).map(({ house, heads }) => ({ house, heads, goal: Math.max(GOAL_LEAST, Math.ceil(task.goal * heads)) }));
  await Store.create({ task, startsAt: now, endsAt: endFor(now), houses });
  current = await Store.running();
  isToldEmpty = false;
  console.info(`[${RESOURCE}] Week ${current.id}: ${task.id}, until ${new Date(current.endsAt).toISOString()}, ${houses.map(({ house, goal }) => `${house} ${goal}`).join(", ")}`);
  await Herald.tellAll(news());
  changed();
}

async function turn(now) {
  if (current && now < current.endsAt) return;
  if (current) await close(now);
  const task = await choose(now);
  if (task) await begin(task, now);
  else tellEmpty();
}

async function tick() {
  const now = Date.now();
  await turn(now);
  if (now - paidAt >= HOUR_MS) await pay(now);
}

function raise(house, amount) {
  current = { ...current, houses: current.houses.map((row) => (row.house === house ? { ...row, done: row.done + amount } : row)) };
  changed();
  return current.houses.find((row) => row.house === house);
}

async function noteReached({ house, goal, done, reachedAt }, at) {
  if (reachedAt || done < goal || !(await Store.markReached(current.id, house, at))) return;
  current = { ...current, houses: current.houses.map((row) => (row.house === house ? { ...row, reachedAt: at } : row)) };
  Herald.reached(current, house);
}

async function findWanted(taskId, now) {
  const all = await states(now);
  if (taskId === "") return Tasks.pick(all.filter(({ task }) => task.id !== current?.task.id), current?.task);
  const entry = all.find(({ task }) => task.id === taskId);
  return entry && Tasks.isPickable(entry) && taskId !== current?.task.id ? entry.task : null;
}

async function redraw(character, { weekId, taskId, reason }) {
  const now = Date.now();
  await turn(now);
  if ((current?.id ?? null) !== weekId) refuse("staff.changed");
  const task = await findWanted(taskId, now);
  if (!task) refuse("staff.noOther");
  console.info(`[${RESOURCE}] Week ${weekId ?? "none"} redrawn by ${character.name} (${character.id}): ${reason}`);
  if (current) await Store.setAside(current.id, character, reason, now);
  current = null;
  await begin(task, now);
}

module.exports = { load, tick, turn, raise, noteReached, redraw, states, news, running: () => current };
