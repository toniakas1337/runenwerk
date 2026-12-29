// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { season: settings } = require("./config.js");
const { toDateTime, toMs } = require("./time.js");

const Db = Core.service("db");
const School = Core.service("school", ["calendar"]);

const DAY_MS = 86400000;
const DAYS_PER_WEEK = 7;
const SCHOOL = "school";
const WEEKS = "weeks";
const COLUMNS = "id, kind, number, starts_at, ends_at";
const [YEAR, MONTH, DAY] = settings.start.split("-").map(Number);
const LENGTH = settings.weeks * DAYS_PER_WEEK;

let known = null;

function shape(row) {
  return {
    id: Number(row.id),
    kind: String(row.kind),
    number: Number(row.number),
    start: row.starts_at === null ? null : toMs(row.starts_at),
    end: toMs(row.ends_at),
  };
}

function fromSchool() {
  const { schoolYear, start, end } = School.calendar();
  if (!schoolYear) return { kind: SCHOOL, number: 0, start: null, end: start };
  return { kind: SCHOOL, number: schoolYear, start, end };
}

function startOf(number) {
  return new Date(YEAR, MONTH - 1, DAY + (number - 1) * LENGTH).getTime();
}

function fromWeeks(now) {
  if (now < startOf(1)) return { kind: WEEKS, number: 0, start: null, end: startOf(1) };
  const rough = Math.floor((now - startOf(1)) / (LENGTH * DAY_MS)) + 1;
  const number = [rough + 1, rough, rough - 1].find((one) => one >= 1 && startOf(one) <= now);
  return { kind: WEEKS, number, start: startOf(number), end: startOf(number + 1) };
}

async function unfinishedSchoolYear(now) {
  const rows = await Db.query(`SELECT ${COLUMNS} FROM rw_club_season WHERE kind = ? AND ends_at > ? ORDER BY number DESC LIMIT 1`, [
    SCHOOL,
    toDateTime(now),
  ]);
  return rows.length ? shape(rows[0]) : null;
}

async function ensure({ kind, number, start, end }) {
  await Db.query(
    `INSERT INTO rw_club_season (kind, number, starts_at, ends_at) VALUES (?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE starts_at = VALUES(starts_at), ends_at = VALUES(ends_at)`,
    [kind, number, start === null ? null : toDateTime(start), toDateTime(end)],
  );
  const rows = await Db.query(`SELECT ${COLUMNS} FROM rw_club_season WHERE kind = ? AND number = ?`, [kind, number]);
  return shape(rows[0]);
}

function isSame(a, b) {
  return a !== null && a.kind === b.kind && a.number === b.number && a.end === b.end;
}

async function current() {
  const now = Date.now();
  const meant = Core.has("school") ? fromSchool() : ((await unfinishedSchoolYear(now)) ?? fromWeeks(now));
  if (!isSame(known, meant)) known = await ensure(meant);
  return known;
}

async function list(currentId) {
  const rows = await Db.query(
    `SELECT ${COLUMNS} FROM rw_club_season AS season
     WHERE id = ? OR EXISTS (SELECT 1 FROM rw_club_rating AS rating WHERE rating.season_id = season.id)
     ORDER BY ends_at DESC, id DESC`,
    [currentId],
  );
  return rows.map(shape);
}

module.exports = { current, list };
