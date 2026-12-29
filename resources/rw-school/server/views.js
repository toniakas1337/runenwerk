// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { RESOURCE, isOnline } = require("./base.js");
const { Refusal } = require("./validate.js");
const { lesson: rules, rooms, exam } = require("./config.js");
const { MINUTE_MS } = require("./time.js");
const Closing = require("./closing.js");
const Calendar = require("./calendar.js");
const Curriculum = require("./curriculum.js");
const Standing = require("./standing.js");
const Exam = require("./exam.js");
const SelfStudy = require("./selfstudy.js");
const Records = require("./records.js");
const Lesson = require("./lesson.js");
const Timetable = require("./timetable.js");
const Staff = require("./staff.js");

const Characters = Core.service("characters");
const Locale = Core.locale(RESOURCE);

const UPCOMING = 5;

function showSubjects(student, schoolYear, sources, learned) {
  const known = learned.map((entry) => entry.topic);
  const subjects = Standing.assess(student, schoolYear, sources).filter((subject) => !Curriculum.isSecret(subject.id));
  return subjects.map((subject) => ({
    ...subject,
    topics: Curriculum.topicsOf(subject.id, student.year).map(({ id, name, kind }) => ({ id, name, kind, learned: known.includes(id) })),
  }));
}

async function overview(player, character) {
  const student = await Records.get(character);
  const calendar = Calendar.calendar();
  const [teachingSubjects, learned, sources, upcoming, enrolled, reports, isStaff] = await Promise.all([
    Records.teachingSubjects(character.id),
    Records.learned(character.id),
    Standing.load(calendar.schoolYear, character.id),
    Timetable.upcoming(),
    Timetable.enrolled(character.id),
    Closing.reports(character.id),
    Staff.can(player),
  ]);
  const lessons = upcoming.map((lesson) => Timetable.show(lesson, student, enrolled));
  return {
    section: "overview",
    character: { name: character.name, year: student.year, graduated: student.graduated },
    roles: { teacher: teachingSubjects.length > 0, staff: isStaff, subjects: teachingSubjects },
    calendar,
    subjects: showSubjects(student, calendar.schoolYear, sources, learned),
    upcoming: lessons.filter((lesson) => lesson.enrolled || lesson.own || lesson.canEnrol).slice(0, UPCOMING),
    reports,
  };
}

async function timetable(player, character) {
  const student = await Records.get(character);
  const [upcoming, enrolled] = await Promise.all([Timetable.upcoming(), Timetable.enrolled(character.id)]);
  return { section: "timetable", lessons: upcoming.map((lesson) => Timetable.show(lesson, student, enrolled)) };
}

async function showParticipants(run) {
  const { lesson } = run;
  const teacher = Characters.playerOf(lesson.teacherId);
  const participants = Lesson.participantsOf(run);
  const characterIds = participants.map((entry) => entry.characterId);
  const [records, knowers, grades] = await Promise.all([
    Records.many(characterIds),
    lesson.topic ? Records.knowers(characterIds, lesson.topic) : [],
    lesson.kind === "exam" ? Standing.gradesIn(lesson.subject, lesson.schoolYear, lesson.year, characterIds) : new Map(),
  ]);
  return participants.map((entry) => {
    const player = Characters.playerOf(entry.characterId);
    return {
      characterId: entry.characterId,
      name: entry.name,
      year: records.find((record) => record.characterId === entry.characterId)?.year ?? 1,
      online: isOnline(player),
      near: Lesson.isNear(player, teacher),
      minutes: entry.minutes,
      present: entry.minutes >= rules.presentMin,
      knows: knowers.includes(entry.characterId),
      practice: entry.practice,
      grade: grades.get(entry.characterId) ?? null,
    };
  });
}

async function showRun(run, student) {
  if (!run) return null;
  return {
    lesson: Timetable.show({ ...run.lesson, taken: run.participants.size }, student, []),
    sinceMin: Math.floor((Date.now() - run.since) / MINUTE_MS),
    participants: await showParticipants(run),
  };
}

async function teaching(player, character) {
  const teachingSubjects = await Records.teachingSubjects(character.id);
  if (!teachingSubjects.length) throw new Refusal(Locale.text("common.teachersOnly"));
  const [student, lessons] = await Promise.all([Records.get(character), Timetable.ofTeacher(character.id)]);
  return {
    section: "teaching",
    subjects: teachingSubjects.map((id) => ({
      id,
      name: Curriculum.subjectName(id),
      topics: Curriculum.topicsOfSubject(id).map((topic) => ({ id: topic.id, name: topic.name, year: topic.year })),
    })),
    rooms,
    durations: rules.durations,
    maxSeats: rules.maxSeats,
    planAheadDays: rules.planAheadDays,
    examWeek: Calendar.isExamWeek(),
    grades: exam.grades,
    lessons: lessons.map((lesson) => Timetable.show(lesson, student, [])),
    running: await showRun(Lesson.runOf(character.id), student),
  };
}

async function studyDesk(player, character) {
  return SelfStudy.state(player, await Records.get(character));
}

async function examDesk(player, character) {
  return Exam.state(player, await Records.get(character));
}

async function staff(player) {
  if (!(await Staff.can(player))) throw new Refusal(Locale.text("common.staffOnly"));
  return Staff.state();
}

const SECTIONS = new Map([
  ["overview", overview],
  ["timetable", timetable],
  ["teaching", teaching],
  ["studyDesk", studyDesk],
  ["examDesk", examDesk],
  ["staff", staff],
]);

module.exports = { SECTIONS, overview };
