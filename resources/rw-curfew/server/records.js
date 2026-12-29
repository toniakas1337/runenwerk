// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { points, record } = require("./config.js");
const { DAY_MS, toDateTime, toMs, midnight } = require("./time.js");

const Db = Core.service("db");
const School = Core.service("school", ["calendar"]);

const COLUMNS = "id, character_id, character_name, catcher_id, catcher_name, catcher_role, house, points, caught_at";
const TABLE = `CREATE TABLE IF NOT EXISTS rw_curfew_catch (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  character_id BIGINT UNSIGNED NOT NULL,
  character_name VARCHAR(96) NOT NULL,
  catcher_id BIGINT UNSIGNED NOT NULL,
  catcher_name VARCHAR(96) NOT NULL,
  catcher_role VARCHAR(48) NOT NULL,
  house VARCHAR(32) NULL,
  points INT UNSIGNED NOT NULL DEFAULT 0,
  school_year INT NULL,
  caught_at DATETIME NOT NULL,
  KEY idx_rw_curfew_catch_character (character_id, caught_at),
  KEY idx_rw_curfew_catch_time (caught_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`;

function create() {
  return Db.query(TABLE);
}

function shape(row) {
  return {
    id: Number(row.id),
    characterId: Number(row.character_id),
    name: String(row.character_name),
    catcher: String(row.catcher_name),
    role: String(row.catcher_role),
    points: Number(row.points),
    at: toMs(row.caught_at),
  };
}

function schoolYear() {
  if (!Core.has("school")) return null;
  return School.calendar().schoolYear || null;
}

function span() {
  const year = points.span === "schoolYear" ? schoolYear() : null;
  if (year !== null) return { filter: "school_year = ?", value: year, isYear: true };
  return { filter: "caught_at >= ?", value: toDateTime(Date.now() - points.days * DAY_MS), isYear: false };
}

async function summary(characterId) {
  const { filter, value, isYear } = span();
  const rows = await Db.query(`SELECT COUNT(*) AS amount, COALESCE(SUM(points), 0) AS points FROM rw_curfew_catch WHERE character_id = ? AND ${filter}`, [
    characterId,
    value,
  ]);
  return { count: Number(rows[0].amount), points: Number(rows[0].points), isYear, days: points.days };
}

async function pointsToday(characterId) {
  const rows = await Db.query("SELECT COALESCE(SUM(points), 0) AS points FROM rw_curfew_catch WHERE character_id = ? AND caught_at >= ?", [
    characterId,
    toDateTime(midnight(Date.now())),
  ]);
  return Number(rows[0].points);
}

async function lastAt(characterId) {
  const rows = await Db.query("SELECT MAX(caught_at) AS last FROM rw_curfew_catch WHERE character_id = ?", [characterId]);
  return toMs(rows[0]?.last);
}

async function add(student, catcher, role) {
  const added = await Db.query(
    `INSERT INTO rw_curfew_catch
       (character_id, character_name, catcher_id, catcher_name, catcher_role, house, points, school_year, caught_at)
     VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?)`,
    [student.id, student.name, catcher.id, catcher.name, role, student.house, schoolYear(), toDateTime(Date.now())],
  );
  return Number(added.insertId);
}

async function setPoints(id, amount) {
  await Db.query("UPDATE rw_curfew_catch SET points = ? WHERE id = ?", [amount, id]);
}

async function ofCharacter(characterId) {
  const rows = await Db.query(`SELECT ${COLUMNS} FROM rw_curfew_catch WHERE character_id = ? ORDER BY caught_at DESC, id DESC LIMIT ${record.entries}`, [
    characterId,
  ]);
  return rows.map(shape);
}

async function since(ms) {
  const rows = await Db.query(`SELECT ${COLUMNS} FROM rw_curfew_catch WHERE caught_at >= ? ORDER BY caught_at DESC, id DESC LIMIT ${record.nightEntries}`, [
    toDateTime(ms),
  ]);
  return rows.map(shape);
}

module.exports = { create, summary, pointsToday, lastAt, add, setPoints, ofCharacter, since };
