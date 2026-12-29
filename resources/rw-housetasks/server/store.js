// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { HOUSES } = require("./config.js");

const Db = Core.service("db");

const WEEK = "id, status, task, starts_at, ends_at, closed_at, redrawn_name, redrawn_reason";

function shapeWeek(row) {
  return {
    id: Number(row.id),
    status: String(row.status),
    task: JSON.parse(row.task),
    startsAt: Number(row.starts_at),
    endsAt: Number(row.ends_at),
    closedAt: Number(row.closed_at),
    redrawnBy: row.redrawn_name === null ? "" : String(row.redrawn_name),
    reason: row.redrawn_reason === null ? "" : String(row.redrawn_reason),
  };
}

function shapeHouse(row) {
  return {
    house: String(row.house),
    heads: Number(row.heads),
    goal: Number(row.goal),
    done: Number(row.done),
    reachedAt: Number(row.reached_at),
    isBest: Number(row.is_best) === 1,
    points: Number(row.points),
  };
}

function inOrder(rows) {
  return HOUSES.map((house) => rows.find((row) => row.house === house)).filter(Boolean);
}

async function housesOf(weekId) {
  return inOrder((await Db.query("SELECT * FROM rw_housetasks_house WHERE week_id = ?", [weekId])).map(shapeHouse));
}

async function withHouses(rows) {
  return Promise.all(rows.map(shapeWeek).map(async (week) => ({ ...week, houses: await housesOf(week.id) })));
}

async function totals(weekId) {
  const rows = await Db.query("SELECT house, SUM(amount) AS done FROM rw_housetasks_deed WHERE week_id = ? GROUP BY house", [weekId]);
  return new Map(rows.map((row) => [String(row.house), Number(row.done)]));
}

async function running() {
  const [week] = await withHouses(await Db.query(`SELECT ${WEEK} FROM rw_housetasks_week WHERE status = 'running' ORDER BY id DESC LIMIT 1`));
  if (!week) return null;
  const sums = await totals(week.id);
  return { ...week, houses: week.houses.map((row) => ({ ...row, done: sums.get(row.house) ?? 0 })) };
}

async function closed(limit) {
  return withHouses(await Db.query(`SELECT ${WEEK} FROM rw_housetasks_week WHERE status = 'closed' ORDER BY id DESC LIMIT ${limit}`));
}

async function redrawn(limit) {
  return (await Db.query(`SELECT ${WEEK} FROM rw_housetasks_week WHERE status = 'redrawn' ORDER BY id DESC LIMIT ${limit}`)).map(shapeWeek);
}

async function recentTasks(limit) {
  const rows = await Db.query(`SELECT task FROM rw_housetasks_week WHERE status <> 'draft' ORDER BY id DESC LIMIT ${limit}`);
  return rows.map((row) => JSON.parse(row.task));
}

async function firstStart() {
  const rows = await Db.query("SELECT MIN(starts_at) AS start FROM rw_housetasks_week");
  return Number(rows[0]?.start ?? 0);
}

async function create({ task, startsAt, endsAt, houses }) {
  await Db.query("DELETE FROM rw_housetasks_week WHERE status = 'draft'");
  const added = await Db.query("INSERT INTO rw_housetasks_week (status, task_id, task, starts_at, ends_at) VALUES ('draft', ?, ?, ?, ?)", [
    task.id,
    JSON.stringify(task),
    startsAt,
    endsAt,
  ]);
  const id = Number(added.insertId);
  await Db.query(`INSERT INTO rw_housetasks_house (week_id, house, heads, goal) VALUES ${houses.map(() => "(?, ?, ?, ?)").join(", ")}`, houses.flatMap(({ house, heads, goal }) => [id, house, heads, goal]));
  await Db.query("UPDATE rw_housetasks_week SET status = 'running' WHERE id = ?", [id]);
}

async function markReached(weekId, house, at) {
  const changed = await Db.query("UPDATE rw_housetasks_house SET reached_at = ? WHERE week_id = ? AND house = ? AND reached_at = 0", [at, weekId, house]);
  return changed.affectedRows > 0;
}

async function close(weekId, results, at) {
  for (const { house, done, isBest, points } of results) {
    await Db.query("UPDATE rw_housetasks_house SET done = ?, is_best = ?, points = ? WHERE week_id = ? AND house = ?", [done, isBest ? 1 : 0, points, weekId, house]);
  }
  await Db.query("UPDATE rw_housetasks_week SET status = 'closed', closed_at = ? WHERE id = ? AND status = 'running'", [at, weekId]);
}

async function setAside(weekId, { id, name }, reason, at) {
  await Db.query(
    "UPDATE rw_housetasks_week SET status = 'redrawn', closed_at = ?, redrawn_by = ?, redrawn_name = ?, redrawn_reason = ? WHERE id = ? AND status = 'running'",
    [at, id, name, reason, weekId],
  );
}

async function unpaid() {
  const rows = await Db.query(
    `SELECT house.week_id, house.house, house.points, week.task FROM rw_housetasks_house AS house
     JOIN rw_housetasks_week AS week ON week.id = house.week_id
     WHERE week.status = 'closed' AND house.points > 0 AND house.paid_at = 0 ORDER BY house.week_id, house.house`,
  );
  return rows.map((row) => ({ weekId: Number(row.week_id), house: String(row.house), points: Number(row.points), task: JSON.parse(row.task) }));
}

async function markPaid(weekId, house, at) {
  await Db.query("UPDATE rw_housetasks_house SET paid_at = ? WHERE week_id = ? AND house = ?", [at, weekId, house]);
}

async function shareOf(weekId, characterId, day) {
  const rows = await Db.query(
    "SELECT COALESCE(SUM(amount), 0) AS total, COALESCE(SUM(IF(day = ?, amount, 0)), 0) AS today FROM rw_housetasks_deed WHERE week_id = ? AND character_id = ?",
    [day, weekId, characterId],
  );
  return { total: Number(rows[0].total), today: Number(rows[0].today) };
}

async function addDeed({ weekId, characterId, house, day, amount, mark, at }) {
  const added = await Db.query(
    "INSERT IGNORE INTO rw_housetasks_deed (week_id, character_id, house, day, amount, mark, done_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
    [weekId, characterId, house, day, amount, mark, at],
  );
  return added.affectedRows > 0;
}

async function helpers(weekId, house) {
  const rows = await Db.query(
    "SELECT character_id, SUM(amount) AS amount FROM rw_housetasks_deed WHERE week_id = ? AND house = ? GROUP BY character_id ORDER BY SUM(amount) DESC, MIN(id)",
    [weekId, house],
  );
  return rows.map((row) => ({ id: Number(row.character_id), amount: Number(row.amount) }));
}

async function sharesOf(characterId, weekIds) {
  if (!weekIds.length) return new Map();
  const rows = await Db.query(
    `SELECT week_id, SUM(amount) AS amount FROM rw_housetasks_deed WHERE character_id = ? AND week_id IN (${weekIds.map(() => "?").join(", ")}) GROUP BY week_id`,
    [characterId, ...weekIds],
  );
  return new Map(rows.map((row) => [Number(row.week_id), Number(row.amount)]));
}

module.exports = {
  running,
  closed,
  redrawn,
  recentTasks,
  firstStart,
  create,
  markReached,
  close,
  setAside,
  totals,
  unpaid,
  markPaid,
  shareOf,
  addDeed,
  helpers,
  sharesOf,
};
