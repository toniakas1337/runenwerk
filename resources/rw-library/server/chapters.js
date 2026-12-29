// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { toDateTime, toMs } = require("./time.js");

const Db = Core.service("db");

async function of(characterId) {
  const [chapters, marks] = await Promise.all([
    Db.query("SELECT book, chapter FROM rw_library_chapter WHERE character_id = ? ORDER BY book, chapter", [characterId]),
    Db.query("SELECT book, chapter, leaf, marked_at FROM rw_library_mark WHERE character_id = ? ORDER BY marked_at DESC", [characterId]),
  ]);
  const read = new Map();
  for (const row of chapters) read.set(String(row.book), [...(read.get(String(row.book)) ?? []), Number(row.chapter)]);
  return { read, marks: new Map(marks.map((row) => [String(row.book), { chapter: Number(row.chapter), leaf: Number(row.leaf), at: toMs(row.marked_at) }])) };
}

async function add(characterId, book, chapter) {
  const added = await Db.query("INSERT IGNORE INTO rw_library_chapter (character_id, book, chapter, read_at) VALUES (?, ?, ?, ?)", [
    characterId, book, chapter, toDateTime(Date.now()),
  ]);
  return added.affectedRows > 0;
}

async function isRead(characterId, book, chapter) {
  const rows = await Db.query("SELECT 1 FROM rw_library_chapter WHERE character_id = ? AND book = ? AND chapter = ? LIMIT 1", [characterId, book, chapter]);
  return rows.length > 0;
}

async function amount(characterId, book) {
  const rows = await Db.query("SELECT COUNT(*) AS amount FROM rw_library_chapter WHERE character_id = ? AND book = ?", [characterId, book]);
  return Number(rows[0].amount);
}

async function mark(characterId, book, { chapter, leaf }) {
  await Db.query(
    `INSERT INTO rw_library_mark (character_id, book, chapter, leaf, marked_at) VALUES (?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE chapter = VALUES(chapter), leaf = VALUES(leaf), marked_at = VALUES(marked_at)`,
    [characterId, book, chapter, leaf, toDateTime(Date.now())],
  );
}

module.exports = { of, add, isRead, amount, mark };
