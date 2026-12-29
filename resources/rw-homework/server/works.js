// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const Db = Core.service("db");

const COLUMNS = "task_id, character_id, account, status, given_at, tries, paused_until, right_count, question_count, essay, handed_at, grade, remark, graded_by, graded_at, points, paid_at, is_seen";
const MINE = "WHERE task_id = ? AND character_id = ?";

function shape(row) {
  return {
    taskId: Number(row.task_id),
    characterId: Number(row.character_id),
    account: String(row.account),
    status: String(row.status),
    givenAt: Number(row.given_at),
    tries: Number(row.tries),
    pausedUntil: Number(row.paused_until),
    right: Number(row.right_count),
    count: Number(row.question_count),
    essay: String(row.essay),
    handedAt: Number(row.handed_at),
    grade: row.grade === null ? null : String(row.grade),
    remark: String(row.remark),
    gradedBy: String(row.graded_by),
    gradedAt: Number(row.graded_at),
    points: row.points === null ? null : Number(row.points),
    paidAt: Number(row.paid_at),
    isSeen: Number(row.is_seen) === 1,
  };
}

async function select(rest, values) {
  return (await Db.query(`SELECT ${COLUMNS} FROM rw_homework_work ${rest}`, values)).map(shape);
}

async function change(sql, values) {
  const changed = await Db.query(`UPDATE rw_homework_work SET ${sql}`, values);
  return changed.affectedRows > 0;
}

async function get(taskId, characterId) {
  return (await select(MINE, [taskId, characterId]))[0] ?? null;
}

async function give(taskId, { characterId, account }, now) {
  const added = await Db.query("INSERT IGNORE INTO rw_homework_work (task_id, character_id, account, given_at, essay) VALUES (?, ?, ?, ?, '')", [taskId, characterId, account, now]);
  return added.affectedRows > 0;
}

function ofCharacter(characterId, limit) {
  return select(`WHERE character_id = ? ORDER BY task_id DESC LIMIT ${limit}`, [characterId]);
}

function ofTask(taskId) {
  return select("WHERE task_id = ? ORDER BY handed_at DESC, character_id", [taskId]);
}

async function counts(taskIds) {
  if (!taskIds.length) return new Map();
  const rows = await Db.query(`SELECT task_id, status, COUNT(*) AS amount FROM rw_homework_work WHERE task_id IN (${taskIds.map(() => "?").join(", ")}) GROUP BY task_id, status`, taskIds);
  return rows.reduce((table, row) => new Map([...table, [Number(row.task_id), { ...table.get(Number(row.task_id)), [row.status]: Number(row.amount) }]]), new Map());
}

function answer({ taskId, characterId, tries }, { right, count, pausedUntil }) {
  return change(`right_count = GREATEST(right_count, ?), question_count = ?, tries = tries + 1, paused_until = ? ${MINE} AND status = 'open' AND tries = ?`, [
    right, count, pausedUntil, taskId, characterId, tries,
  ]);
}

function draft(taskId, characterId, essay) {
  return change(`essay = ? ${MINE} AND status = 'open'`, [essay, taskId, characterId]);
}

function hand({ taskId, characterId }, { essay, grade, isGraded, now }) {
  return change(`status = ?, essay = ?, grade = ?, handed_at = ?, graded_at = ? ${MINE} AND status = 'open'`, [
    isGraded ? "graded" : "handed", essay, grade, now, isGraded ? now : 0, taskId, characterId,
  ]);
}

function grade(taskId, characterId, { grade: given, remark, by, now }) {
  return change(`status = 'graded', grade = ?, remark = ?, graded_by = ?, graded_at = ?, is_seen = 0 ${MINE} AND status IN ('handed', 'graded')`, [
    given, remark, by, now, taskId, characterId,
  ]);
}

function miss(taskId, characterId, { from, remark = "", by = "", now }) {
  return change(`status = 'missed', grade = NULL, remark = ?, graded_by = ?, graded_at = ?, is_seen = 0 ${MINE} AND status IN (${from.map(() => "?").join(", ")})`, [
    remark, by, now, taskId, characterId, ...from,
  ]);
}

function excuse(taskId, characterId, { from, by = "", now }) {
  return change(`status = 'excused', graded_by = ?, graded_at = ?, is_seen = 0 ${MINE} AND status = ?`, [by, now, taskId, characterId, from]);
}

async function dropOpen(taskId) {
  await Db.query("DELETE FROM rw_homework_work WHERE task_id = ? AND status = 'open'", [taskId]);
}

async function dropOne(taskId, characterId) {
  await Db.query(`DELETE FROM rw_homework_work ${MINE} AND status = 'open'`, [taskId, characterId]);
}

function clearEssay(taskId, characterId) {
  return change(`essay = '' ${MINE} AND essay <> ''`, [taskId, characterId]);
}

function markSeen(characterId) {
  return change("is_seen = 1 WHERE character_id = ? AND is_seen = 0", [characterId]);
}

module.exports = { MINE, select, change, get, give, ofCharacter, ofTask, counts, answer, draft, hand, grade, miss, excuse, dropOpen, dropOne, clearEssay, markSeen };
