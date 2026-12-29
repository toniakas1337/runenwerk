// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { reputation, fame, record } = require("./config.js");
const { DAY_MS, toDateTime, toMs, midnight } = require("./time.js");

const Db = Core.service("db");
const School = Core.service("school", ["calendar"]);

const ENGINE = "ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci";
const TABLES = [
  `CREATE TABLE IF NOT EXISTS rw_pranks_prank (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    character_id BIGINT UNSIGNED NOT NULL,
    good VARCHAR(64) NOT NULL,
    victims INT UNSIGNED NOT NULL DEFAULT 0,
    outcome VARCHAR(12) NOT NULL DEFAULT 'open',
    fame INT NOT NULL DEFAULT 0,
    catcher_id BIGINT UNSIGNED NULL,
    catcher_name VARCHAR(96) NULL,
    catcher_role VARCHAR(48) NULL,
    catch_id BIGINT UNSIGNED NULL,
    points INT UNSIGNED NOT NULL DEFAULT 0,
    school_year INT NULL,
    went_off_at DATETIME NOT NULL,
    KEY idx_rw_pranks_prank_character (character_id, went_off_at),
    KEY idx_rw_pranks_prank_year (school_year, character_id),
    KEY idx_rw_pranks_prank_time (went_off_at)
  ) ${ENGINE}`,
  `CREATE TABLE IF NOT EXISTS rw_pranks_hit (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    prank_id BIGINT UNSIGNED NOT NULL,
    character_id BIGINT UNSIGNED NOT NULL,
    victim_id BIGINT UNSIGNED NOT NULL,
    hit_at DATETIME NOT NULL,
    KEY idx_rw_pranks_hit_time (hit_at)
  ) ${ENGINE}`,
  `CREATE TABLE IF NOT EXISTS rw_pranks_detention (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    character_id BIGINT UNSIGNED NOT NULL,
    catcher_name VARCHAR(96) NOT NULL,
    given_at DATETIME NOT NULL,
    ended_at DATETIME NULL,
    ending VARCHAR(12) NULL,
    KEY idx_rw_pranks_detention_open (ended_at, character_id)
  ) ${ENGINE}`,
  `CREATE TABLE IF NOT EXISTS rw_pranks_spot (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    kind VARCHAR(12) NOT NULL,
    area_id VARCHAR(64) NOT NULL,
    x DOUBLE NOT NULL,
    y DOUBLE NOT NULL,
    z DOUBLE NOT NULL,
    yaw DOUBLE NOT NULL DEFAULT 0
  ) ${ENGINE}`,
];

async function create() {
  for (const table of TABLES) await Db.query(table);
  await Db.query("UPDATE rw_pranks_prank SET outcome = 'left' WHERE outcome = 'open'");
  await Db.query("DELETE FROM rw_pranks_hit WHERE hit_at < ?", [toDateTime(Date.now() - record.keepHitsDays * DAY_MS)]);
}

function schoolYear() {
  return Core.has("school") ? School.calendar().schoolYear || null : null;
}

function season() {
  const year = schoolYear();
  if (year !== null) return { filter: "school_year = ?", value: year, isYear: true };
  return { filter: "went_off_at >= ?", value: toDateTime(Date.now() - reputation.days * DAY_MS), isYear: false };
}

async function add(characterId, good, victimIds) {
  const now = toDateTime(Date.now());
  const added = await Db.query("INSERT INTO rw_pranks_prank (character_id, good, victims, school_year, went_off_at) VALUES (?, ?, ?, ?, ?)", [
    characterId,
    good,
    victimIds.length,
    schoolYear(),
    now,
  ]);
  const id = Number(added.insertId);
  for (const victimId of victimIds) {
    await Db.query("INSERT INTO rw_pranks_hit (prank_id, character_id, victim_id, hit_at) VALUES (?, ?, ?, ?)", [id, characterId, victimId, now]);
  }
  return id;
}

function settle(id, outcome, amount = 0) {
  return Db.query("UPDATE rw_pranks_prank SET outcome = ?, fame = ? WHERE id = ?", [outcome, amount, id]);
}

function markCaught(id, { catchId, catcher, role, loss }) {
  return Db.query("UPDATE rw_pranks_prank SET outcome = 'caught', fame = ?, catcher_id = ?, catcher_name = ?, catcher_role = ?, catch_id = ? WHERE id = ?", [
    -loss,
    catcher.id,
    catcher.name,
    role,
    catchId,
    id,
  ]);
}

function setPoints(id, amount) {
  return Db.query("UPDATE rw_pranks_prank SET points = ? WHERE id = ?", [amount, id]);
}

async function hitsSince(ms) {
  const rows = await Db.query("SELECT character_id, victim_id, hit_at FROM rw_pranks_hit WHERE hit_at >= ? ORDER BY id", [toDateTime(ms)]);
  return rows.map((row) => ({ pranksterId: Number(row.character_id), victimId: Number(row.victim_id), at: toMs(row.hit_at) }));
}

async function today(characterId) {
  const [row] = await Db.query(
    `SELECT COALESCE(SUM(GREATEST(fame, 0)), 0) AS fame, COALESCE(SUM(points), 0) AS points
     FROM rw_pranks_prank WHERE character_id = ? AND went_off_at >= ?`,
    [characterId, toDateTime(midnight(Date.now()))],
  );
  return { fame: Number(row.fame), points: Number(row.points) };
}

async function summary(characterId) {
  const { filter, value, isYear } = season();
  const [row] = await Db.query(
    `SELECT COALESCE(SUM(fame), 0) AS fame, COALESCE(SUM(outcome = 'escaped'), 0) AS got_away,
       COUNT(DISTINCT CASE WHEN outcome = 'caught' THEN catch_id END) AS catches,
       COALESCE(SUM(victims), 0) AS victims
     FROM rw_pranks_prank WHERE character_id = ? AND ${filter}`,
    [characterId, value],
  );
  return {
    fame: Math.max(0, Number(row.fame)),
    escaped: Number(row.got_away),
    caught: Number(row.catches),
    victims: Number(row.victims),
    isYear,
    days: reputation.days,
  };
}

async function ofCharacter(characterId) {
  const rows = await Db.query(
    `SELECT id, good, victims, outcome, fame, catcher_name, catcher_role, points, went_off_at
     FROM rw_pranks_prank WHERE character_id = ? ORDER BY went_off_at DESC, id DESC LIMIT ${record.entries}`,
    [characterId],
  );
  return rows.map((row) => ({
    id: Number(row.id),
    good: String(row.good),
    victims: Number(row.victims),
    outcome: String(row.outcome),
    fame: Number(row.fame),
    catcher: row.catcher_name === null ? "" : String(row.catcher_name),
    role: row.catcher_role === null ? "" : String(row.catcher_role),
    points: Number(row.points),
    at: toMs(row.went_off_at),
  }));
}

async function notorious() {
  const { filter, value } = season();
  const rows = await Db.query(
    `SELECT character_id, SUM(fame) AS total FROM rw_pranks_prank WHERE ${filter}
     GROUP BY character_id HAVING total >= ? AND total > 0 ORDER BY total DESC, MIN(id) LIMIT ${fame.rows}`,
    [value, reputation.ranks[fame.fromRank - 1]],
  );
  return rows.map((row) => ({ characterId: Number(row.character_id), fame: Number(row.total) }));
}

module.exports = { create, add, settle, markCaught, setPoints, hitsSince, today, summary, ofCharacter, notorious };
