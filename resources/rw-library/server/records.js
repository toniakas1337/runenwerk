// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { traceEntries } = require("./config.js");
const { toDateTime, toMs } = require("./time.js");

const Db = Core.service("db");
const Characters = Core.service("characters");

const COLUMNS = "character_id, book, kind, status, sittings, last_at, done_at";

function shape(row) {
  return {
    characterId: Number(row.character_id),
    book: String(row.book),
    kind: String(row.kind),
    status: String(row.status),
    sittings: Number(row.sittings),
    lastAt: toMs(row.last_at),
    doneAt: row.done_at ? toMs(row.done_at) : 0,
  };
}

async function of(characterId) {
  const rows = await Db.query(`SELECT ${COLUMNS} FROM rw_library_reading WHERE character_id = ? ORDER BY last_at DESC`, [characterId]);
  return rows.map(shape);
}

async function begin(characterId, book) {
  const now = toDateTime(Date.now());
  await Db.query(
    `INSERT INTO rw_library_reading (character_id, book, kind, status, sittings, last_at) VALUES (?, ?, ?, 'reading', 0, ?)
     ON DUPLICATE KEY UPDATE sittings = IF(status = 'taken', 0, sittings), done_at = NULL, status = VALUES(status), last_at = VALUES(last_at)`,
    [characterId, book.id, book.kind, now],
  );
}

async function advance(characterId, bookId, needed) {
  await Db.query("UPDATE rw_library_reading SET sittings = sittings + 1 WHERE character_id = ? AND book = ? AND status = 'reading'", [characterId, bookId]);
  await Db.query("UPDATE rw_library_reading SET status = 'done', done_at = ? WHERE character_id = ? AND book = ? AND status = 'reading' AND sittings >= ?", [
    toDateTime(Date.now()), characterId, bookId, needed,
  ]);
  const rows = await Db.query(`SELECT ${COLUMNS} FROM rw_library_reading WHERE character_id = ? AND book = ?`, [characterId, bookId]);
  return rows.length ? shape(rows[0]) : null;
}

async function finishPlain(characterId, bookId) {
  const now = toDateTime(Date.now());
  const added = await Db.query(
    "INSERT IGNORE INTO rw_library_reading (character_id, book, kind, status, sittings, last_at, done_at) VALUES (?, ?, 'open', 'done', 1, ?, ?)",
    [characterId, bookId, now, now],
  );
  return added.affectedRows > 0;
}

async function take(characterId, bookId) {
  const changed = await Db.query("UPDATE rw_library_reading SET status = 'taken' WHERE character_id = ? AND book = ? AND kind = 'forbidden' AND status <> 'taken'", [
    characterId, bookId,
  ]);
  return changed.affectedRows > 0;
}

async function readers() {
  const rows = (await Db.query(
    `SELECT ${COLUMNS} FROM rw_library_reading WHERE kind = 'forbidden' ORDER BY last_at DESC LIMIT ${traceEntries}`,
  )).map(shape);
  const names = new Map((await Characters.names([...new Set(rows.map((row) => row.characterId))])).map(({ id, name }) => [id, name]));
  return rows.map((row) => ({ ...row, name: names.get(row.characterId) ?? "" }));
}

module.exports = { of, begin, advance, finishPlain, take, readers };
