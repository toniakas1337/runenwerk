// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const Db = Core.service("db");
const Library = Core.service("library");

const COLUMNS = "id, school_year, week, due_week, subject, class, book, chapter, question, teacher_id, teacher_name, set_at, due_at, status";

function shape(row) {
  return {
    id: Number(row.id),
    schoolYear: Number(row.school_year),
    week: Number(row.week),
    dueWeek: Number(row.due_week),
    subject: String(row.subject),
    class: Number(row.class),
    book: String(row.book),
    chapter: Number(row.chapter),
    question: String(row.question),
    teacherId: row.teacher_id === null ? null : Number(row.teacher_id),
    teacher: String(row.teacher_name),
    setAt: Number(row.set_at),
    dueAt: Number(row.due_at),
    status: String(row.status),
  };
}

async function select(rest, values) {
  return (await Db.query(`SELECT ${COLUMNS} FROM rw_homework_task ${rest}`, values)).map(shape);
}

async function get(id) {
  return Number.isInteger(id) ? ((await select("WHERE id = ?", [id]))[0] ?? null) : null;
}

function running(now) {
  return select("WHERE status = 'open' AND due_at > ? ORDER BY due_at, id", [now]);
}

function due(now) {
  return select("WHERE status = 'open' AND due_at <= ? ORDER BY due_at, id", [now]);
}

async function many(ids) {
  return ids.length ? select(`WHERE id IN (${ids.map(() => "?").join(", ")})`, ids) : [];
}

async function ofSubjects(subjects, limit) {
  if (!subjects.length) return [];
  const mine = `subject IN (${subjects.map(() => "?").join(", ")})`;
  const [recent, detained] = await Promise.all([
    select(`WHERE status <> 'withdrawn' AND ${mine} ORDER BY status = 'open' DESC, due_at DESC, id DESC LIMIT ${limit}`, subjects),
    select(`WHERE id IN (SELECT task_id FROM rw_homework_detention WHERE lifted_at = 0) AND ${mine} ORDER BY due_at DESC, id DESC`, subjects),
  ]);
  const shown = new Set(recent.map(({ id }) => id));
  return [...recent, ...detained.filter(({ id }) => !shown.has(id))];
}

async function covered(schoolYear, week) {
  const rows = await Db.query("SELECT DISTINCT subject, class FROM rw_homework_task WHERE school_year = ? AND week <= ? AND due_week >= ? AND status <> 'withdrawn'", [schoolYear, week, week]);
  return new Set(rows.map((row) => `${row.subject}:${row.class}`));
}

async function openOf(teacherId, now) {
  const rows = await Db.query("SELECT COUNT(*) AS amount FROM rw_homework_task WHERE teacher_id = ? AND status = 'open' AND due_at > ?", [teacherId, now]);
  return Number(rows[0].amount);
}

async function add(task, calendarMark = null) {
  const added = await Db.query(
    `INSERT IGNORE INTO rw_homework_task (school_year, week, due_week, subject, class, book, chapter, question, teacher_id, teacher_name, set_at, due_at, calendar_mark)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [task.schoolYear, task.week, task.dueWeek, task.subject, task.class, task.book, task.chapter, task.question, task.teacherId, task.teacher, task.setAt, task.dueAt, calendarMark],
  );
  return added.affectedRows ? get(Number(added.insertId)) : null;
}

async function setStatus(id, status) {
  const changed = await Db.query("UPDATE rw_homework_task SET status = ? WHERE id = ? AND status = 'open'", [status, id]);
  return changed.affectedRows > 0;
}

async function replace(id) {
  const changed = await Db.query("UPDATE rw_homework_task SET status = 'withdrawn', calendar_mark = NULL WHERE id = ? AND status = 'open'", [id]);
  return changed.affectedRows > 0;
}

function fromCalendar({ schoolYear, subject, class: year, week }) {
  return select("WHERE school_year = ? AND subject = ? AND class = ? AND week = ? AND status = 'open' AND teacher_id IS NULL", [schoolYear, subject, year, week]);
}

function describe(task) {
  const book = Library.book(task.book);
  const chapter = book?.chapters[task.chapter];
  return {
    id: task.id,
    subject: task.subject,
    class: task.class,
    book: task.book,
    bookTitle: book?.title ?? task.book,
    chapter: task.chapter,
    chapterTitle: chapter?.title ?? "",
    questions: chapter?.questions ?? 0,
    question: task.question,
    teacher: task.teacher,
    isFromCalendar: task.teacherId === null,
    setAt: task.setAt,
    dueAt: task.dueAt,
    isRunning: task.status === "open" && task.dueAt > Date.now(),
  };
}

module.exports = { get, running, due, many, ofSubjects, covered, openOf, add, setStatus, replace, fromCalendar, describe };
