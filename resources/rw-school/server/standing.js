// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { promotion, lesson: rules } = require("./config.js");
const { placeholders } = require("./tables.js");
const { toDateTime } = require("./time.js");
const Calendar = require("./calendar.js");
const Curriculum = require("./curriculum.js");
const Homework = require("./homework.js");

const Db = Core.service("db");

const TERMS = [1, 2];
const EMPTY = { held: new Map(), attended: new Map(), grades: new Map(), homework: new Map() };

function shapeGrade(row) {
  return {
    characterId: Number(row.character_id),
    subject: String(row.subject),
    year: Number(row.year),
    grade: String(row.grade),
    mistakes: Number(row.mistakes),
    via: String(row.via),
    attempts: Number(row.attempts),
  };
}

async function readHeld(schoolYear) {
  const rows = await Db.query(
    `SELECT subject, year, term, COUNT(*) AS amount FROM rw_school_lesson
     WHERE school_year = ? AND kind = 'lesson' AND status = 'ended' AND TIMESTAMPDIFF(MINUTE, started_at, ended_at) >= ?
     GROUP BY subject, year, term`,
    [schoolYear, rules.minDurationMin],
  );
  return new Map(rows.map((row) => [`${row.subject}:${row.year}:${row.term}`, Number(row.amount)]));
}

async function readAttended(schoolYear, characterId) {
  const rows = await Db.query(
    `SELECT e.character_id, l.subject, l.year, l.term, COUNT(*) AS amount
     FROM rw_school_enrolment e JOIN rw_school_lesson l ON l.id = e.lesson_id
     WHERE l.school_year = ? AND l.kind = 'lesson' AND l.status = 'ended' AND e.present = 1 ${characterId ? "AND e.character_id = ?" : ""}
     GROUP BY e.character_id, l.subject, l.year, l.term`,
    characterId ? [schoolYear, characterId] : [schoolYear],
  );
  return new Map(rows.map((row) => [`${row.character_id}:${row.subject}:${row.year}:${row.term}`, Number(row.amount)]));
}

async function readGrades(schoolYear, characterId) {
  const rows = await Db.query(
    `SELECT character_id, subject, year, grade, mistakes, via, attempts FROM rw_school_exam
     WHERE school_year = ? ${characterId ? "AND character_id = ?" : ""}`,
    characterId ? [schoolYear, characterId] : [schoolYear],
  );
  return new Map(rows.map(shapeGrade).map((entry) => [`${entry.characterId}:${entry.subject}`, entry]));
}

async function load(schoolYear, characterId = 0) {
  if (schoolYear < 1) return EMPTY;
  const readHomework = characterId ? Homework.readIfPossible : Homework.read;
  const [held, attended, grades, homework] = await Promise.all([readHeld(schoolYear), readAttended(schoolYear, characterId), readGrades(schoolYear, characterId), readHomework(schoolYear, characterId)]);
  return { held, attended, grades, homework };
}

function requiredIn(student, subject, schoolYear, term, held) {
  if (!Curriculum.isCompulsory(subject.id, student.year)) return 0;
  if (Calendar.isBefore({ schoolYear, term }, { schoolYear: student.sinceSchoolYear, term: student.sinceTerm })) return 0;
  return Math.min(promotion.lessonsPerTerm, held.get(`${subject.id}:${student.year}:${term}`) ?? 0);
}

function current(student, subjectId, grades) {
  const entry = grades.get(`${student.characterId}:${subjectId}`);
  return entry?.year === student.year ? entry : null;
}

function assess(student, schoolYear, { held, attended, grades, homework }) {
  if (student.graduated) return [];
  return Curriculum.subjectsOfYear(student.year).map((subject) => ({
    id: subject.id,
    name: subject.name,
    compulsory: Curriculum.isCompulsory(subject.id, student.year),
    attended: TERMS.map((term) => attended.get(`${student.characterId}:${subject.id}:${student.year}:${term}`) ?? 0),
    required: TERMS.map((term) => requiredIn(student, subject, schoolYear, term, held)),
    grade: Homework.weigh(current(student, subject.id, grades)?.grade ?? null, homework.get(`${student.characterId}:${subject.id}:${student.year}`)),
  }));
}

function isPassed(grade) {
  return promotion.passed.includes(grade);
}

function isPromoted(subjects) {
  return subjects
    .filter((subject) => subject.compulsory)
    .every((subject) => isPassed(subject.grade) && subject.attended.every((amount, index) => amount >= subject.required[index]));
}

async function grade(characterId, subject, schoolYear, year) {
  const rows = await Db.query(
    "SELECT character_id, subject, year, grade, mistakes, via, attempts FROM rw_school_exam WHERE character_id = ? AND subject = ? AND school_year = ? AND year = ?",
    [characterId, subject, schoolYear, year],
  );
  return rows.length ? shapeGrade(rows[0]) : null;
}

async function gradesIn(subject, schoolYear, year, characterIds) {
  if (!characterIds.length) return new Map();
  const rows = await Db.query(
    `SELECT character_id, grade FROM rw_school_exam WHERE subject = ? AND school_year = ? AND year = ? AND character_id IN (${placeholders(characterIds)})`,
    [subject, schoolYear, year, ...characterIds],
  );
  return new Map(rows.map((row) => [Number(row.character_id), String(row.grade)]));
}

async function writeGrade({ characterId, subject, schoolYear, year, grade: given, mistakes, via, examinerName, attempts }) {
  await Db.query(
    `INSERT INTO rw_school_exam (character_id, subject, school_year, year, grade, mistakes, via, examiner_name, attempts, taken_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE year = VALUES(year), grade = VALUES(grade), mistakes = VALUES(mistakes), via = VALUES(via),
       examiner_name = VALUES(examiner_name), attempts = VALUES(attempts), taken_at = VALUES(taken_at)`,
    [characterId, subject, schoolYear, year, given, mistakes, via, examinerName, attempts, toDateTime(Date.now())],
  );
}

module.exports = { load, current, assess, isPassed, isPromoted, grade, gradesIn, writeGrade };
