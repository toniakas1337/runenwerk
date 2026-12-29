// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { permission, record, rewards, week: turn } = require("./config.js");
const { logError } = require("./base.js");
const { dayOf, endFor } = require("./time.js");
const Members = require("./members.js");
const Store = require("./store.js");
const Tasks = require("./tasks.js");
const Weeks = require("./weeks.js");

const Characters = Core.service("characters");
const Permissions = Core.service("permissions", ["can"]);

const GLOW_STEPS = 10;
const REDRAWN_ROWS = 8;
const RULES = { goal: rewards.goal, best: rewards.best, timeZone: turn.timeZone };

async function canLead(player) {
  try {
    return Boolean(permission) && Core.has("permissions") && (await Permissions.can(player, permission)) === true;
  } catch (err) {
    logError(err);
    return false;
  }
}

function describe(task) {
  return { id: task.id, deed: task.counts, title: Tasks.titleOf(task), text: Tasks.textOf(task) };
}

function glowOf({ done, goal }) {
  if (done === 0) return 0;
  return Math.max(1, Math.min(GLOW_STEPS, Math.floor((done / goal) * GLOW_STEPS))) / GLOW_STEPS;
}

async function helpersOf(week, house) {
  const rows = await Store.helpers(week.id, house);
  const names = new Map((await Characters.names(rows.map(({ id }) => id))).map(({ id, name }) => [id, name]));
  return rows.map((row) => ({ ...row, name: names.get(row.id) ?? "" }));
}

async function showOwn(week, characterId, { house, isExempt }) {
  const row = week.houses.find((entry) => entry.house === house);
  if (!row) return null;
  const [share, helpers] = await Promise.all([Store.shareOf(week.id, characterId, dayOf(Date.now())), helpersOf(week, house)]);
  const { goal, done } = row;
  return { house, goal, done, helpers, today: share.today, total: share.total, perDay: week.task.perDay, perWeek: week.task.perWeek, isExempt };
}

async function showWeek(week, characterId, member) {
  if (!week) return null;
  return {
    id: week.id,
    task: describe(week.task),
    endsAt: week.endsAt,
    isOver: Date.now() >= week.endsAt,
    own: await showOwn(week, characterId, member),
    houses: week.houses.map((row) => ({ house: row.house, glow: glowOf(row) })),
  };
}

async function showPast(characterId) {
  const weeks = await Store.closed(record.weeks);
  const shares = await Store.sharesOf(characterId, weeks.map(({ id }) => id));
  return weeks.map(({ id, task, startsAt, endsAt, houses }) => ({
    id,
    task: describe(task),
    startsAt,
    endsAt,
    share: shares.get(id) ?? 0,
    houses: houses.map(({ house, goal, done, isBest, points }) => ({ house, goal, done, isBest, points })),
  }));
}

async function showStaff(week) {
  const now = Date.now();
  const [states, redrawn] = await Promise.all([Weeks.states(now), Store.redrawn(REDRAWN_ROWS)]);
  return {
    houses: week ? week.houses.map(({ house, heads, goal, done }) => ({ house, heads, goal, done })) : [],
    tasks: states.map((entry) => ({ ...describe(entry.task), state: entry.task.id === week?.task.id ? "running" : entry.state, isPickable: entry.task.id !== week?.task.id && Tasks.isPickable(entry) })),
    redrawn: redrawn.map(({ id, task, closedAt, redrawnBy, reason }) => ({ id, title: Tasks.titleOf(task), at: closedAt, by: redrawnBy, reason })),
    endsAt: endFor(now),
  };
}

async function read(player, character) {
  const week = Weeks.running();
  const [member, isLead] = await Promise.all([Members.refresh(character.id), canLead(player)]);
  const [shown, past, staff] = await Promise.all([showWeek(week, character.id, member), showPast(character.id), isLead ? showStaff(week) : null]);
  return { me: { id: character.id, name: character.name, house: member.house, isExempt: member.isExempt }, week: shown, past, staff, rules: RULES };
}

module.exports = { read, canLead };
