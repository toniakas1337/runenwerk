// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const Db = Core.service("db");
const { missed } = require("./config.js");
const Marks = require("./marks.js");

function readResult(row, now) {
  const status = String(row.status);
  const fromAnswers = Marks.fromAnswers(Number(row.right_count), Number(row.question_count));
  if (status === "graded") return { grade: String(row.grade) };
  if (status === "handed") return fromAnswers ? { grade: fromAnswers } : null;
  if (status === "missed") return { isMissed: true };
  if (status !== "open" || Number(row.due_at) > now) return null;
  if (Number(row.tries) > 0 && !row.question) return { grade: fromAnswers };
  return Number(row.due_at) - Number(row.given_at) >= missed.leastMs ? { isMissed: true } : null;
}

function join(before, result) {
  return { ...before, grades: result.isMissed ? before.grades : [...before.grades, result.grade], missed: before.missed + (result.isMissed ? 1 : 0) };
}

async function results(schoolYear, characterId = 0) {
  const rows = await Db.query(
    `SELECT w.character_id, w.status, w.grade, w.tries, w.right_count, w.question_count, w.given_at, t.subject, t.class, t.question, t.due_at
     FROM rw_homework_work w JOIN rw_homework_task t ON t.id = w.task_id
     WHERE t.school_year = ? AND t.status <> 'withdrawn' ${characterId ? "AND w.character_id = ?" : ""}`,
    characterId ? [schoolYear, characterId] : [schoolYear],
  );
  const now = Date.now();
  const table = new Map();
  for (const row of rows) {
    const result = readResult(row, now);
    if (!result) continue;
    const key = `${row.character_id}:${row.subject}:${row.class}`;
    const before = table.get(key) ?? { characterId: Number(row.character_id), subject: String(row.subject), year: Number(row.class), grades: [], missed: 0 };
    table.set(key, join(before, result));
  }
  return [...table.values()];
}

module.exports = { results };
