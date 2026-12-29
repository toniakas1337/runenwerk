// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const Db = Core.service("db");

const COLUMNS = "id, character_id, task_id, reason, given_by, given_at";

function shape(row) {
  return { id: Number(row.id), characterId: Number(row.character_id), taskId: Number(row.task_id), reason: String(row.reason), by: String(row.given_by), at: Number(row.given_at) };
}

async function openOf(characterIds) {
  if (!characterIds.length) return [];
  const rows = await Db.query(`SELECT ${COLUMNS} FROM rw_homework_detention WHERE lifted_at = 0 AND character_id IN (${characterIds.map(() => "?").join(", ")}) ORDER BY id`, characterIds);
  return rows.map(shape);
}

async function get(id) {
  const rows = Number.isInteger(id) ? await Db.query(`SELECT ${COLUMNS} FROM rw_homework_detention WHERE id = ? AND lifted_at = 0`, [id]) : [];
  return rows.length ? shape(rows[0]) : null;
}

async function give({ characterId, taskId, reason, by }) {
  await Db.query("INSERT INTO rw_homework_detention (character_id, task_id, reason, given_by, given_at) VALUES (?, ?, ?, ?, ?)", [characterId, taskId, reason, by, Date.now()]);
}

async function lift(id, by) {
  const changed = await Db.query("UPDATE rw_homework_detention SET lifted_by = ?, lifted_at = ? WHERE id = ? AND lifted_at = 0", [by, Date.now(), id]);
  return changed.affectedRows > 0;
}

module.exports = { openOf, get, give, lift };
