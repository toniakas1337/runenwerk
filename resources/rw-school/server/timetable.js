// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { RESOURCE, tellCharacter } = require("./base.js");
const { Refusal, readText, readInt, readChoice, demand } = require("./validate.js");
const { YEARS, lesson: rules, rooms } = require("./config.js");
const { MINUTE_MS, DAY_MS, toDateTime, toMs } = require("./time.js");
const Calendar = require("./calendar.js");
const Curriculum = require("./curriculum.js");

const Db = Core.service("db");
const Locale = Core.locale(RESOURCE);

const KINDS = ["lesson", "exam"];
const TITLE_MAX = 80;
const PLANNED_MAX = 40;
const LIST_MAX = 200;
const OPEN = "l.status IN ('planned', 'running')";
const COLUMNS = `l.id, l.kind, l.subject, l.year, l.topic, l.title, l.room, l.teacher_id, l.teacher_name, l.starts_at, l.duration_min,
  l.seats, l.status, l.school_year, l.term, l.started_at,
  (SELECT COUNT(*) FROM rw_school_enrolment e WHERE e.lesson_id = l.id) AS taken`;

function shape(row) {
  return {
    id: Number(row.id),
    kind: String(row.kind),
    subject: String(row.subject),
    year: Number(row.year),
    topic: row.topic ? String(row.topic) : "",
    title: String(row.title),
    room: String(row.room),
    teacherId: Number(row.teacher_id),
    teacherName: String(row.teacher_name),
    start: toMs(row.starts_at),
    durationMin: Number(row.duration_min),
    seats: Number(row.seats),
    status: String(row.status),
    schoolYear: Number(row.school_year),
    term: Number(row.term),
    startedAt: row.started_at ? toMs(row.started_at) : 0,
    taken: Number(row.taken),
  };
}

async function one(id) {
  const rows = await Db.query(`SELECT ${COLUMNS} FROM rw_school_lesson l WHERE l.id = ?`, [id]);
  return rows.length ? shape(rows[0]) : null;
}

async function upcoming(now = Date.now()) {
  const rows = await Db.query(
    `SELECT ${COLUMNS} FROM rw_school_lesson l WHERE ${OPEN} AND l.starts_at < ? ORDER BY l.starts_at, l.id LIMIT ${LIST_MAX}`,
    [toDateTime(now + rules.planAheadDays * DAY_MS)],
  );
  return rows.map(shape);
}

async function ofTeacher(characterId) {
  const rows = await Db.query(
    `SELECT ${COLUMNS} FROM rw_school_lesson l WHERE ${OPEN} AND l.teacher_id = ? ORDER BY l.starts_at, l.id LIMIT ${LIST_MAX}`,
    [characterId],
  );
  return rows.map(shape);
}

async function running() {
  const rows = await Db.query(`SELECT ${COLUMNS} FROM rw_school_lesson l WHERE l.status = 'running' ORDER BY l.id`);
  return rows.map(shape);
}

async function underWay() {
  const open = (await running()).filter(({ subject }) => !Curriculum.isSecret(subject));
  return open.map(({ id, subject, year, room }) => ({ id, subject: Curriculum.subjectName(subject), year, room }));
}

async function enrolled(characterId) {
  const rows = await Db.query(
    `SELECT e.lesson_id FROM rw_school_enrolment e JOIN rw_school_lesson l ON l.id = e.lesson_id WHERE e.character_id = ? AND ${OPEN}`,
    [characterId],
  );
  return rows.map((row) => Number(row.lesson_id));
}

async function next(characterId) {
  const [lessons, enrolledIds] = await Promise.all([upcoming(), enrolled(characterId)]);
  const lesson = lessons.find(({ id, teacherId }) => teacherId === Number(characterId) || enrolledIds.includes(id));
  if (!lesson) return null;
  const subject = Curriculum.subjectName(lesson.subject);
  const { start: at, room } = lesson;
  return Curriculum.isSecret(lesson.subject) ? { subject, at, room } : { subject, topic: lesson.title, at, room };
}

async function participants(lessonId) {
  const rows = await Db.query("SELECT character_id, character_name, minutes FROM rw_school_enrolment WHERE lesson_id = ? ORDER BY enrolled_at", [lessonId]);
  return rows.map((row) => ({ characterId: Number(row.character_id), name: String(row.character_name), minutes: Number(row.minutes) }));
}

function blocks(lesson, student, isEnrolled, now = Date.now()) {
  if (lesson.teacherId === student.characterId) return Locale.text("enrol.ownLesson");
  if (student.graduated) return Locale.text("common.graduated");
  if (isEnrolled) return Locale.text("enrol.already");
  if (lesson.status !== "planned" && lesson.status !== "running") return Locale.text("enrol.notHeld");
  if (lesson.status === "planned" && lesson.start <= now) return Locale.text("enrol.overdue");
  if (lesson.year > student.year) return Locale.text("enrol.yearTooLow", { year: lesson.year });
  if (lesson.taken >= lesson.seats) return Locale.text("enrol.full");
  return "";
}

function show(lesson, student, enrolledIds, now = Date.now()) {
  const isEnrolled = enrolledIds.includes(lesson.id);
  const reason = blocks(lesson, student, isEnrolled, now);
  const isOwn = lesson.teacherId === student.characterId;
  return {
    id: lesson.id,
    kind: lesson.kind,
    subject: lesson.subject,
    subjectName: Curriculum.subjectName(lesson.subject),
    year: lesson.year,
    title: lesson.title,
    topic: isOwn || !Curriculum.isSecret(lesson.subject) ? lesson.topic : "",
    room: Curriculum.roomName(lesson.room),
    teacher: lesson.teacherName,
    start: lesson.start,
    durationMin: lesson.durationMin,
    seats: lesson.seats,
    taken: lesson.taken,
    status: lesson.status,
    enrolled: isEnrolled,
    own: isOwn,
    canEnrol: !reason,
    reason,
  };
}

function readStart(value, kind, now) {
  const start = Number.isFinite(value) ? Math.floor(value / MINUTE_MS) * MINUTE_MS : 0;
  if (start <= now) throw new Refusal(Locale.text("lesson.startInFuture"));
  if (start > now + rules.planAheadDays * DAY_MS) throw new Refusal(Locale.text("lesson.tooFarAhead", { days: rules.planAheadDays }));
  if (kind !== "exam") return start;
  if (Calendar.termAt(start).schoolYear !== Calendar.termAt(now).schoolYear || !Calendar.isExamWeek(start)) {
    throw new Refusal(Locale.text("lesson.examWeekOnly"));
  }
  return start;
}

function readTopic(value, kind, subject, year) {
  if (value === undefined || value === null || value === "") return null;
  if (kind === "exam") throw new Refusal(Locale.text("lesson.examHasNoTopic"));
  const topic = Curriculum.topic(value);
  if (!topic || topic.subject !== subject.id || topic.year !== year) throw new Refusal(Locale.text("lesson.topicMismatch"));
  return topic;
}

function readTitle(value, kind, subject, topic) {
  if (value !== undefined && value !== null && value !== "") {
    return demand(readText(value, 1, TITLE_MAX), Locale.text("lesson.titleTooLong", { max: TITLE_MAX }));
  }
  if (topic) return subject.secret ? subject.name : topic.name;
  if (kind === "exam") return Locale.text("lesson.examTitle", { subject: subject.name }).slice(0, TITLE_MAX);
  throw new Refusal(Locale.text("lesson.titleMissing"));
}

function readDraft(data, teachingSubjects, now) {
  const kind = demand(readChoice(data.kind, KINDS), Locale.text("lesson.unknownKind"));
  const subject = demand(Curriculum.subject(data.subject), Locale.text("common.unknownSubject"));
  if (!teachingSubjects.includes(subject.id)) throw new Refusal(Locale.text("lesson.notYourSubject", { subject: subject.name }));
  const year = demand(readInt(data.year, 1, YEARS), Locale.text("common.chooseYear", { years: YEARS }));
  const topic = readTopic(data.topic, kind, subject, year);
  return {
    kind,
    subject,
    year,
    topic,
    title: readTitle(data.title, kind, subject, topic),
    room: demand(readChoice(data.room, rooms.map((room) => room.id)), Locale.text("lesson.unknownRoom")),
    start: readStart(data.start, kind, now),
    durationMin: demand(readChoice(data.durationMin, rules.durations), Locale.text("lesson.unknownDuration")),
    seats: demand(readInt(data.seats, 1, rules.maxSeats), Locale.text("lesson.seatsRange", { max: rules.maxSeats })),
  };
}

async function checkFree(characterId, draft) {
  const planned = await ofTeacher(characterId);
  if (planned.length >= PLANNED_MAX) throw new Refusal(Locale.text("lesson.tooManyPlanned"));
  const end = draft.start + draft.durationMin * MINUTE_MS;
  const overlaps = planned.some((lesson) => lesson.start < end && lesson.start + lesson.durationMin * MINUTE_MS > draft.start);
  if (overlaps) throw new Refusal(Locale.text("lesson.overlap"));
}

async function create(character, teachingSubjects, data) {
  const draft = readDraft(data, teachingSubjects, Date.now());
  await checkFree(character.id, draft);
  const { schoolYear, term } = Calendar.termAt(draft.start);
  const added = await Db.query(
    `INSERT INTO rw_school_lesson
       (kind, subject, year, topic, title, room, teacher_id, teacher_name, starts_at, duration_min, seats, status, school_year, term)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'planned', ?, ?)`,
    [
      draft.kind,
      draft.subject.id,
      draft.year,
      draft.topic?.id ?? null,
      draft.title,
      draft.room,
      character.id,
      character.name,
      toDateTime(draft.start),
      draft.durationMin,
      draft.seats,
      schoolYear,
      term,
    ],
  );
  console.info(`[${RESOURCE}] Character ${character.id} (${character.name}) plans lesson ${added.insertId}: ${draft.subject.id}, year ${draft.year}, ${toDateTime(draft.start)}`);
  return Locale.text("lesson.created", { title: draft.title });
}

async function own(character, id) {
  const lesson = Number.isInteger(id) ? await one(id) : null;
  if (!lesson || lesson.teacherId !== character.id) throw new Refusal(Locale.text("lesson.notYours"));
  return lesson;
}

async function strike(lesson) {
  const changed = await Db.query("UPDATE rw_school_lesson SET status = 'cancelled' WHERE id = ? AND status = 'planned'", [lesson.id]);
  if (!changed.affectedRows) return false;
  for (const { characterId } of await participants(lesson.id)) {
    tellCharacter(characterId, Locale.text("lesson.cancelledNotice", { title: lesson.title, teacher: lesson.teacherName }), "warning");
  }
  return true;
}

async function cancel(character, id) {
  const lesson = await own(character, id);
  if (lesson.status === "running") throw new Refusal(Locale.text("lesson.alreadyRunning"));
  if (!(await strike(lesson))) throw new Refusal(Locale.text("lesson.cannotCancel"));
  return Locale.text("lesson.cancelled", { title: lesson.title });
}

async function cancelSubject(characterId, subject) {
  const planned = (await ofTeacher(characterId)).filter((lesson) => lesson.subject === subject && lesson.status === "planned");
  let amount = 0;
  for (const lesson of planned) {
    if (await strike(lesson)) amount += 1;
  }
  if (amount) console.info(`[${RESOURCE}] ${amount} planned lessons of character ${characterId} in ${subject} cancelled, the teaching subject was taken away`);
  return amount;
}

async function cancelExpired(now = Date.now()) {
  const changed = await Db.query("UPDATE rw_school_lesson SET status = 'cancelled' WHERE status = 'planned' AND starts_at < ?", [
    toDateTime(now - rules.lateMin * MINUTE_MS),
  ]);
  if (changed.affectedRows) console.info(`[${RESOURCE}] ${changed.affectedRows} lessons cancelled because nobody started them`);
}

async function countTaken(lessonId) {
  const rows = await Db.query("SELECT COUNT(*) AS amount FROM rw_school_enrolment WHERE lesson_id = ?", [lessonId]);
  return Number(rows[0]?.amount ?? 0);
}

async function enrol(character, student, id) {
  const lesson = Number.isInteger(id) ? await one(id) : null;
  if (!lesson) throw new Refusal(Locale.text("enrol.unknownLesson"));
  const reason = blocks(lesson, student, (await enrolled(character.id)).includes(lesson.id));
  if (reason) throw new Refusal(reason);
  const added = await Db.query("INSERT IGNORE INTO rw_school_enrolment (lesson_id, character_id, character_name, enrolled_at) VALUES (?, ?, ?, ?)", [
    lesson.id,
    character.id,
    character.name,
    toDateTime(Date.now()),
  ]);
  if (!added.affectedRows) throw new Refusal(Locale.text("enrol.already"));
  if ((await countTaken(lesson.id)) <= lesson.seats) return lesson;
  await Db.query("DELETE FROM rw_school_enrolment WHERE lesson_id = ? AND character_id = ?", [lesson.id, character.id]);
  throw new Refusal(Locale.text("enrol.full"));
}

async function unenrol(character, id) {
  const lesson = Number.isInteger(id) ? await one(id) : null;
  if (!lesson) throw new Refusal(Locale.text("enrol.unknownLesson"));
  if (lesson.status !== "planned" && lesson.status !== "running") throw new Refusal(Locale.text("enrol.over"));
  const removed = await Db.query("DELETE FROM rw_school_enrolment WHERE lesson_id = ? AND character_id = ?", [lesson.id, character.id]);
  if (!removed.affectedRows) throw new Refusal(Locale.text("enrol.notEnrolled"));
  return lesson;
}

module.exports = {
  underWay,
  one,
  upcoming,
  ofTeacher,
  running,
  enrolled,
  next,
  participants,
  show,
  create,
  own,
  cancel,
  cancelSubject,
  cancelExpired,
  enrol,
  unenrol,
};
