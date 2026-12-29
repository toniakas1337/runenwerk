// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { RESOURCE, reading, routine } = require("./config.js");
const { logError, announce } = require("./base.js");
const { DAY_MS, toDateTime, toMs, midnight } = require("./time.js");
const Draft = require("./draft.js");

const Db = Core.service("db");
const School = Core.service("school");

const COLUMNS = "id, module, kind, text_key, data, happened_at, school_year, year, visibility";
const PUBLIC = ["public"];
const OWN = ["public", "private"];

function parse(text) {
  try {
    return JSON.parse(text);
  } catch {
    return {};
  }
}

function numberOrNull(value) {
  return value === null || value === undefined ? null : Number(value);
}

function shape(row) {
  return {
    id: Number(row.id),
    module: String(row.module),
    kind: String(row.kind),
    key: String(row.text_key),
    values: parse(row.data),
    at: toMs(row.happened_at),
    schoolYear: numberOrNull(row.school_year),
    year: numberOrNull(row.year),
    visibility: String(row.visibility),
  };
}

async function currentChapter(characterId) {
  if (!Core.has("school")) return { schoolYear: null, year: null };
  try {
    return { schoolYear: School.calendar().schoolYear, year: await School.year(characterId) };
  } catch (err) {
    logError(err);
    return { schoolYear: null, year: null };
  }
}

async function countToday(characterId, kind) {
  const rows = await Db.query("SELECT COUNT(*) AS amount FROM rw_chronicle_entry WHERE character_id = ? AND kind = ? AND happened_at >= ?", [
    characterId,
    kind,
    toDateTime(midnight(Date.now())),
  ]);
  return Number(rows[0].amount);
}

async function insert(characterId, draft, chapter) {
  const added = await Db.query(
    `INSERT IGNORE INTO rw_chronicle_entry
       (character_id, module, kind, text_key, data, happened_at, school_year, year, visibility, is_routine, mark)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      characterId,
      draft.module,
      draft.kind,
      draft.key,
      JSON.stringify(draft.values),
      toDateTime(draft.at),
      chapter.schoolYear,
      chapter.year,
      draft.visibility,
      draft.routine ? 1 : 0,
      draft.mark,
    ],
  );
  return added.affectedRows ? Number(added.insertId) : null;
}

async function add(characterId, raw) {
  const draft = Draft.read(characterId, raw);
  if (draft.routine && (await countToday(characterId, draft.kind)) >= routine.perDay) return null;
  const chapter = await currentChapter(characterId);
  const id = await insert(characterId, draft, chapter);
  if (id === null) return null;
  const { module, kind, key, at, visibility } = draft;
  const values = visibility === "public" ? draft.values : {};
  announce("rw:chronicle:added", { characterId, id, module, kind, key, values, at, visibility, ...chapter });
  return id;
}

async function rewrite(characterId, mark, key, values) {
  const changed = await Db.query("UPDATE rw_chronicle_entry SET text_key = ?, data = ? WHERE character_id = ? AND mark = ?", [
    key,
    JSON.stringify(values),
    characterId,
    `${RESOURCE}:${mark}`,
  ]);
  return changed.affectedRows > 0;
}

function slots(values) {
  return values.map(() => "?").join(", ");
}

async function newest(characterId, visibilities, limit, filter = "", values = []) {
  const rows = await Db.query(
    `SELECT ${COLUMNS} FROM rw_chronicle_entry
     WHERE character_id = ? AND visibility IN (${slots(visibilities)}) ${filter}
     ORDER BY happened_at DESC, id DESC LIMIT ${limit}`,
    [characterId, ...visibilities, ...values],
  );
  return rows.map(shape);
}

function list(characterId, { withPrivate = false, limit = reading.maxEntries } = {}) {
  const most = Math.min(Math.max(1, Math.floor(Number(limit)) || 1), reading.maxEntries);
  return newest(characterId, withPrivate === true ? OWN : PUBLIC, most);
}

async function ofChapter(characterId, visibilities, schoolYear) {
  return (await newest(characterId, visibilities, reading.maxEntries, "AND school_year <=> ?", [schoolYear])).reverse();
}

async function chapters(characterId, visibilities) {
  const rows = await Db.query(
    `SELECT school_year, MIN(year) AS year, COUNT(*) AS amount FROM rw_chronicle_entry
     WHERE character_id = ? AND visibility IN (${slots(visibilities)})
     GROUP BY school_year ORDER BY school_year`,
    [characterId, ...visibilities],
  );
  return rows.map((row) => ({ schoolYear: numberOrNull(row.school_year), year: numberOrNull(row.year), amount: Number(row.amount) }));
}

async function latest(characterId, kind, name, value) {
  const rows = await Db.query(
    `SELECT text_key, data FROM rw_chronicle_entry
     WHERE character_id = ? AND module = ? AND kind = ? AND JSON_VALUE(data, ?) = ?
     ORDER BY id DESC LIMIT 1`,
    [characterId, RESOURCE, kind, `$.${name}`, value],
  );
  return rows.length ? { key: String(rows[0].text_key), values: parse(rows[0].data) } : null;
}

async function firstAt(characterId) {
  const rows = await Db.query("SELECT MIN(happened_at) AS start FROM rw_chronicle_entry WHERE character_id = ?", [characterId]);
  return toMs(rows[0]?.start);
}

async function setVisibility(characterId, id, visibility) {
  const changed = await Db.query(
    "UPDATE rw_chronicle_entry SET visibility = ? WHERE id = ? AND character_id = ? AND visibility <> 'removed'",
    [visibility, id, characterId],
  );
  return changed.affectedRows > 0;
}

async function sweep() {
  const thinned = await Db.query(
    `DELETE FROM rw_chronicle_entry WHERE id IN (
       SELECT id FROM (
         SELECT id, happened_at, ROW_NUMBER() OVER (PARTITION BY character_id, kind ORDER BY happened_at DESC, id DESC) AS place
         FROM rw_chronicle_entry WHERE is_routine = 1
       ) AS ranked
       WHERE place > ? AND happened_at < ?
     )`,
    [routine.keepNewest, toDateTime(Date.now() - routine.keepDays * DAY_MS)],
  );
  if (thinned.affectedRows) console.info(`[${RESOURCE}] ${thinned.affectedRows} old routine entries thinned out`);
}

module.exports = { PUBLIC, OWN, add, rewrite, list, ofChapter, chapters, latest, firstAt, countToday, setVisibility, sweep };
