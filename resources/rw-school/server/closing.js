// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { RESOURCE, logError, tell, tellCharacter, announce } = require("./base.js");
const { YEARS, flying } = require("./config.js");
const { toDateTime, toMs } = require("./time.js");
const Calendar = require("./calendar.js");
const Homework = require("./homework.js");
const Standing = require("./standing.js");
const Records = require("./records.js");
const Flying = require("./flying.js");

const Db = Core.service("db");
const House = Core.service("house");
const Locale = Core.locale(RESOURCE);

const REPORTS_MAX = 20;
const GRACE_MS = 300000;

const reminded = new Set();
let isRunning = false;

function sum(numbers) {
  return numbers.reduce((total, number) => total + number, 0);
}

function forTerm(subjects) {
  return subjects.map((subject) => ({ name: subject.name, attended: subject.attended[0], required: subject.required[0], grade: null }));
}

function forSchoolYear(subjects) {
  return subjects.map((subject) => ({
    name: subject.name,
    attended: sum(subject.attended.map((amount, index) => Math.min(amount, subject.required[index]))),
    required: sum(subject.required),
    grade: subject.grade,
  }));
}

function nextStep(year, isPromoted) {
  if (!isPromoted) return { year, graduated: false };
  return year >= YEARS ? { year: YEARS, graduated: true } : { year: year + 1, graduated: false };
}

function describe(step, isPromoted) {
  if (step.graduated) return Locale.text("reports.graduated");
  if (isPromoted) return Locale.text("reports.promoted", { year: step.year });
  return Locale.text("reports.repeating", { year: step.year });
}

async function enter(student, { schoolYear, term }, kind, subjects, isPromoted) {
  const added = await Db.query(
    `INSERT IGNORE INTO rw_school_report (character_id, school_year, term, year, kind, subjects, promoted, seen, issued_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?)`,
    [student.characterId, schoolYear, term, student.year, kind, JSON.stringify(subjects), isPromoted, toDateTime(Date.now())],
  );
  if (added.affectedRows) reminded.delete(student.characterId);
  return added.affectedRows > 0;
}

async function issueInterimReport(student, term, subjects) {
  if (await enter(student, term, "interim", forTerm(subjects), null)) {
    tellCharacter(student.characterId, Locale.text("reports.interim"));
  }
}

async function readAnnualReport(characterId, { schoolYear, term }) {
  const rows = await Db.query("SELECT year, promoted FROM rw_school_report WHERE character_id = ? AND school_year = ? AND term = ?", [
    characterId,
    schoolYear,
    term,
  ]);
  return rows.length ? { year: Number(rows[0].year), isPromoted: Number(rows[0].promoted) === 1 } : null;
}

async function issueAnnualReport(student, term, subjects) {
  const verdict = Standing.isPromoted(subjects);
  const isNew = await enter(student, term, "annual", forSchoolYear(subjects), verdict ? 1 : 0);
  const report = isNew ? { year: student.year, isPromoted: verdict } : await readAnnualReport(student.characterId, term);
  if (!report) return;
  const { isPromoted } = report;
  const step = nextStep(report.year, isPromoted);
  const appliesNow = isPromoted ? await Records.promote(student.characterId, report.year, step) : isNew;
  if (!appliesNow) return;
  announce("rw:school:promoted", { characterId: student.characterId, year: step.year, graduated: step.graduated, promoted: isPromoted });
  tellCharacter(student.characterId, describe(step, isPromoted), isPromoted ? "success" : "warning");
  if (isPromoted && !step.graduated && step.year === flying.fromYear) await Flying.giveOwn(student.characterId).catch(logError);
}

async function issue(student, term, sources) {
  const subjects = Standing.assess(student, term.schoolYear, sources).filter((subject) => subject.compulsory);
  if (term.term === 1) await issueInterimReport(student, term, subjects);
  else await issueAnnualReport(student, term, subjects);
}

async function readHouseCup() {
  if (!Core.has("house")) return null;
  try {
    return JSON.stringify(await House.standings());
  } catch (err) {
    logError(err);
    return null;
  }
}

async function close(term) {
  const sources = await Standing.load(term.schoolYear);
  const all = await Records.students();
  const meant = all.filter((student) => !Calendar.isBefore(term, { schoolYear: student.sinceSchoolYear, term: student.sinceTerm }));
  let failed = 0;
  for (const student of meant) {
    try {
      await issue(student, term, sources);
    } catch (err) {
      failed += 1;
      console.error(`[${RESOURCE}] The report of character ${student.characterId} for school year ${term.schoolYear}, term ${term.term} has failed.`);
      logError(err);
    }
  }
  if (failed) return false;

  const houseCup = term.term === 2 ? await readHouseCup() : null;
  await Db.query("INSERT IGNORE INTO rw_school_closing (school_year, term, closed_at, house_cup) VALUES (?, ?, ?, ?)", [
    term.schoolYear,
    term.term,
    toDateTime(Date.now()),
    houseCup,
  ]);
  if (term.term === 2) announce("rw:school:yearEnd", { schoolYear: term.schoolYear });
  console.info(`[${RESOURCE}] School year ${term.schoolYear}, term ${term.term} closed: ${meant.length} reports`);
  return true;
}

async function catchUp() {
  const rows = await Db.query("SELECT school_year, term FROM rw_school_closing");
  const done = rows.map((row) => `${row.school_year}:${row.term}`);
  const pending = Calendar.endedTerms(Date.now() - GRACE_MS).filter((term) => !done.includes(`${term.schoolYear}:${term.term}`));
  for (const term of pending) {
    if (!(await close(term))) return;
  }
}

async function check() {
  if (isRunning || Homework.isAwaited()) return;
  isRunning = true;
  try {
    await catchUp();
  } finally {
    isRunning = false;
  }
}

function readSubjects(value) {
  try {
    const subjects = typeof value === "string" ? JSON.parse(value) : value;
    return Array.isArray(subjects) ? subjects : [];
  } catch {
    return [];
  }
}

function shapeReport(row) {
  return {
    schoolYear: Number(row.school_year),
    term: Number(row.term),
    kind: String(row.kind),
    year: Number(row.year),
    promoted: row.promoted === null ? null : Number(row.promoted) === 1,
    seen: Number(row.seen) === 1,
    issued: toMs(row.issued_at),
    subjects: readSubjects(row.subjects),
  };
}

async function reports(characterId) {
  const rows = await Db.query(
    `SELECT school_year, term, kind, year, promoted, seen, issued_at, subjects FROM rw_school_report
     WHERE character_id = ? ORDER BY school_year DESC, term DESC LIMIT ${REPORTS_MAX}`,
    [characterId],
  );
  const list = rows.map(shapeReport);
  if (list.some((report) => !report.seen)) {
    await Db.query("UPDATE rw_school_report SET seen = 1 WHERE character_id = ? AND seen = 0", [characterId]);
  }
  return list;
}

async function remind(player, character) {
  if (reminded.has(character.id)) return;
  reminded.add(character.id);
  const rows = await Db.query("SELECT 1 FROM rw_school_report WHERE character_id = ? AND seen = 0 LIMIT 1", [character.id]);
  if (rows.length) tell(player, Locale.text("reports.reminder"));
}

module.exports = { check, reports, remind };
