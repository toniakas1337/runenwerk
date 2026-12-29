// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const { schoolYear: settings } = require("./config.js");
const { DAY_MS, midnight } = require("./time.js");

const DAYS_PER_WEEK = 7;
const [YEAR, MONTH, DAY] = settings.start.split("-").map(Number);
const DAYS_PER_SCHOOL_YEAR = settings.weeks * DAYS_PER_WEEK;
const DAYS_PER_TERM = settings.termWeeks * DAYS_PER_WEEK;

function dayAfter(days) {
  return new Date(YEAR, MONTH - 1, DAY + days).getTime();
}

function startOf(schoolYear) {
  return dayAfter((schoolYear - 1) * DAYS_PER_SCHOOL_YEAR);
}

function schoolYearAt(time) {
  if (time < startOf(1)) return 0;
  const rough = Math.floor((time - startOf(1)) / (DAYS_PER_SCHOOL_YEAR * DAY_MS)) + 1;
  return [rough + 1, rough, rough - 1].find((schoolYear) => schoolYear >= 1 && startOf(schoolYear) <= time);
}

function bounds(schoolYear) {
  const meant = Math.max(schoolYear, 1);
  return {
    start: startOf(meant),
    end: startOf(meant + 1),
    termEnd: dayAfter((meant - 1) * DAYS_PER_SCHOOL_YEAR + DAYS_PER_TERM),
    examStart: dayAfter(meant * DAYS_PER_SCHOOL_YEAR - settings.examDays),
  };
}

function termAt(time = Date.now()) {
  const schoolYear = schoolYearAt(time);
  if (!schoolYear) return { schoolYear: 0, term: 0 };
  return { schoolYear, term: time < bounds(schoolYear).termEnd ? 1 : 2 };
}

function weekAt(time, start) {
  const days = Math.round((midnight(time) - start) / DAY_MS);
  return Math.floor(days / DAYS_PER_WEEK) + 1;
}

function isExamWeek(time = Date.now()) {
  const schoolYear = schoolYearAt(time);
  return schoolYear > 0 && time >= bounds(schoolYear).examStart;
}

function calendar(time = Date.now()) {
  const { schoolYear, term } = termAt(time);
  const frame = bounds(schoolYear);
  return {
    schoolYear,
    term,
    week: schoolYear ? weekAt(time, frame.start) : 0,
    weeks: settings.weeks,
    examWeek: isExamWeek(time),
    ...frame,
  };
}

function isBefore(a, b) {
  return a.schoolYear < b.schoolYear || (a.schoolYear === b.schoolYear && a.term < b.term);
}

function endedTerms(time = Date.now()) {
  const now = termAt(time);
  const all = Array.from({ length: now.schoolYear }, (_, index) => index + 1).flatMap((schoolYear) => [
    { schoolYear, term: 1 },
    { schoolYear, term: 2 },
  ]);
  return all.filter((term) => isBefore(term, now));
}

module.exports = { termAt, calendar, bounds, isExamWeek, isBefore, endedTerms };
