// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { RESOURCE, plays, tell } = require("./base.js");
const { Refusal, demand } = require("./validate.js");
const { exam: rules } = require("./config.js");
const Calendar = require("./calendar.js");
const Curriculum = require("./curriculum.js");
const Standing = require("./standing.js");
const Places = require("./places.js");
const Records = require("./records.js");
const Practice = require("./practice.js");

const Locale = Core.locale(RESOURCE);

const SCORED = ["completed", "failed"];

function blocks(entry, isExamWeek) {
  if (!isExamWeek) return Locale.text("exam.examWeekOnly");
  if (entry?.via === "teacher") return Locale.text("exam.examinedByTeacher");
  if (entry && Standing.isPassed(entry.grade)) return Locale.text("exam.alreadyPassed");
  if ((entry?.attempts ?? 0) >= rules.attempts) return Locale.text("exam.noAttemptsLeft");
  return "";
}

async function state(player, student) {
  const calendar = Calendar.calendar();
  const { grades } = await Standing.load(calendar.schoolYear, student.characterId);
  const subjects = student.graduated ? [] : Curriculum.compulsorySubjects(student.year);
  return {
    section: "examDesk",
    atDesk: Places.isAt(player, "examDesk"),
    examWeek: calendar.examWeek,
    examStart: calendar.examStart,
    subjects: subjects.map((subject) => {
      const entry = Standing.current(student, subject.id, grades);
      const reason = blocks(entry, calendar.examWeek);
      return {
        id: subject.id,
        name: subject.name,
        grade: entry?.grade ?? null,
        attempts: entry?.attempts ?? 0,
        maxAttempts: rules.attempts,
        open: !reason,
        reason,
      };
    }),
  };
}

function describe(subject, grade, wasAborted) {
  const values = { subject: subject.name, grade };
  if (Standing.isPassed(grade)) return Locale.text(wasAborted ? "exam.passedAborted" : "exam.passed", values);
  return Locale.text(wasAborted ? "exam.notPassedAborted" : "exam.notPassed", values);
}

async function finish(player, character, student, subject, schoolYear, results, last) {
  if (!results.length || last === "error") {
    tell(player, Locale.text("exam.notStarted"), "warning");
    return;
  }
  const mistakes = rules.rounds - results.filter((status) => status === "completed").length;
  const grade = rules.grades[Math.min(mistakes, rules.grades.length - 1)];
  const old = await Standing.grade(character.id, subject.id, schoolYear, student.year);
  if (old?.via === "teacher") {
    tell(player, Locale.text("exam.teacherGradeStands"));
    return;
  }
  const isBetter = !old || mistakes < old.mistakes;
  await Standing.writeGrade({
    characterId: character.id,
    subject: subject.id,
    schoolYear,
    year: student.year,
    grade: isBetter ? grade : old.grade,
    mistakes: isBetter ? mistakes : old.mistakes,
    via: "desk",
    examinerName: null,
    attempts: (old?.attempts ?? 0) + 1,
  });
  console.info(`[${RESOURCE}] Character ${character.id} (${character.name}): exam ${subject.id} at the desk, ${mistakes} mistakes, grade ${grade}`);
  tell(player, describe(subject, grade, !SCORED.includes(last)), Standing.isPassed(grade) ? "success" : "warning");
}

async function start(player, character, data) {
  const student = await Records.get(character);
  if (student.graduated) throw new Refusal(Locale.text("common.graduated"));
  if (!Places.isAt(player, "examDesk")) throw new Refusal(Locale.text("exam.notAtDesk"));
  if (Practice.isBusy(player.id)) throw new Refusal(Locale.text("practice.busy"));
  const subject = demand(Curriculum.subject(data.subject), Locale.text("common.unknownSubject"));
  if (!Curriculum.isCompulsory(subject.id, student.year)) throw new Refusal(Locale.text("exam.notInYear"));
  const calendar = Calendar.calendar();
  const reason = blocks(await Standing.grade(character.id, subject.id, calendar.schoolYear, student.year), calendar.examWeek);
  if (reason) throw new Refusal(reason);
  if (!plays(player, character.id) || Practice.isBusy(player.id)) return "";
  Practice.series(player, character, {
    rounds: rules.rounds,
    build: (round) => Practice.forExam(subject, round, rules.rounds),
    continues: () => true,
    onEnd: (results, last) => finish(player, character, student, subject, calendar.schoolYear, results, last),
  });
  return Locale.text("exam.started", { subject: subject.name, rounds: rules.rounds });
}

module.exports = { state, start };
