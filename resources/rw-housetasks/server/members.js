// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { DAY_MS, HOUSES, members: rules } = require("./config.js");
const { logError } = require("./base.js");
const Store = require("./store.js");

const Characters = Core.service("characters");
const Db = Core.service("db");
const House = Core.service("house");
const Groups = Core.service("groups", ["has"]);
const School = Core.service("school", ["year"]);

const GRADUATED = 8;

async function isGraduate(characterId) {
  return !rules.graduates && Core.has("school") && (await School.year(characterId)) === GRADUATED;
}

async function isInExemptGroup(player) {
  if (!Core.has("groups")) return false;
  const hits = await Promise.all(rules.exemptGroups.map((group) => Groups.has(player, group)));
  return hits.includes(true);
}

async function read(characterId) {
  const rows = await Db.query("SELECT house, is_exempt, told_week FROM rw_housetasks_member WHERE character_id = ?", [characterId]);
  if (!rows.length) return null;
  return { house: rows[0].house === null ? null : String(rows[0].house), isExempt: Number(rows[0].is_exempt) === 1, toldWeek: Number(rows[0].told_week) };
}

async function readExempt(player, characterId, known) {
  try {
    if (await isGraduate(characterId)) return true;
    return player ? await isInExemptGroup(player) : (known?.isExempt ?? false);
  } catch (err) {
    logError(err);
    return known?.isExempt ?? false;
  }
}

async function refresh(characterId) {
  const player = Characters.playerOf(characterId);
  const known = await read(characterId);
  const house = (await House.of(characterId)) ?? null;
  const isExempt = await readExempt(player, characterId, known);
  await Db.query(
    `INSERT INTO rw_housetasks_member (character_id, house, is_exempt, seen_at) VALUES (?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE house = VALUES(house), is_exempt = VALUES(is_exempt), seen_at = GREATEST(seen_at, VALUES(seen_at))`,
    [characterId, house, isExempt ? 1 : 0, player ? Date.now() : 0],
  );
  return { house, isExempt, toldWeek: known?.toldWeek ?? 0 };
}

async function markTold(characterId, weekId) {
  const changed = await Db.query("UPDATE rw_housetasks_member SET told_week = ? WHERE character_id = ? AND told_week < ?", [weekId, characterId, weekId]);
  return changed.affectedRows > 0;
}

async function countSeen(since) {
  const rows = await Db.query(
    "SELECT house, COUNT(*) AS members FROM rw_housetasks_member WHERE is_exempt = 0 AND house IS NOT NULL AND seen_at >= ? GROUP BY house",
    [since],
  );
  return rows.map((row) => ({ house: String(row.house), members: Number(row.members) }));
}

async function countHeads(now) {
  const span = rules.activeDays * DAY_MS;
  const firstStart = await Store.firstStart();
  const isWatchedLongEnough = firstStart > 0 && now - firstStart >= span;
  const counts = [await countSeen(now - span), isWatchedLongEnough ? [] : await House.count()];
  const membersOf = (rows, house) => rows.find((row) => row.house === house)?.members ?? 0;
  return HOUSES.map((house) => ({ house, heads: Math.max(rules.least, ...counts.map((rows) => membersOf(rows, house))) }));
}

module.exports = { read, refresh, markTold, countHeads };
