// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const Characters = Core.service("characters");
const Library = Core.service("library");
const { questions, essay, teacher: rules, points, entries } = require("./config.js");
const { Locale } = require("./base.js");
const Detention = require("./detention.js");
const Marks = require("./marks.js");
const Roster = require("./roster.js");
const Subjects = require("./subjects.js");
const Tasks = require("./tasks.js");
const Weeks = require("./weeks.js");
const Works = require("./works.js");

const CLASSES = [1, 2, 3, 4, 5, 6, 7];
const TIME_ZONE = Intl.DateTimeFormat().resolvedOptions().timeZone;

async function describeOwn(work, task) {
  const { questions: count, ...words } = Tasks.describe(task);
  const isOpen = work.status === "open" && task.status === "open";
  return {
    ...words,
    status: work.status,
    isOpen,
    isRead: isOpen ? await Library.isRead(work.characterId, task.book, task.chapter) : true,
    tries: work.tries,
    triesLeft: Math.max(0, questions.tries - work.tries),
    pauseMs: Math.max(0, work.pausedUntil - Date.now()),
    right: work.right,
    count,
    essay: work.essay,
    handedAt: work.handedAt,
    grade: work.status === "graded" ? work.grade : null,
    remark: work.remark,
    gradedBy: work.gradedBy,
    points: work.paidAt ? (work.points ?? 0) : 0,
    isSeen: work.isSeen,
  };
}

async function student(characterId) {
  const year = await Roster.classOf(characterId);
  const works = await Works.ofCharacter(characterId, entries);
  const tasks = new Map((await Tasks.many(works.map(({ taskId }) => taskId))).map((task) => [task.id, task]));
  const all = await Promise.all(works.filter(({ taskId }) => tasks.has(taskId)).map((work) => describeOwn(work, tasks.get(work.taskId))));
  return {
    year,
    open: all.filter((entry) => entry.isOpen && entry.isRunning).sort((a, b) => a.dueAt - b.dueAt || a.id - b.id),
    done: all.filter(({ status }) => status !== "open"),
    detentions: await Detention.openOf([characterId]),
  };
}

function booksFor(subjects) {
  const ids = subjects.map(({ id }) => id);
  return Library.books({ hasQuestions: true })
    .filter(({ kind, subject }) => kind !== "textbook" || ids.includes(subject))
    .map(({ id, kind, subject, year, title, chapters }) => ({ id, kind, subject, year, title, chapters: chapters.map((chapter) => ({ title: chapter.title, isUsable: chapter.questions > 0 })) }));
}

async function describeTasks(subjects) {
  const tasks = await Tasks.ofSubjects(subjects.map(({ id }) => id), entries);
  const counts = await Works.counts(tasks.map(({ id }) => id));
  return tasks.map((task) => ({ ...Tasks.describe(task), counts: { open: 0, handed: 0, graded: 0, missed: 0, excused: 0, ...counts.get(task.id) } }));
}

async function worksOf(taskId) {
  const works = await Works.ofTask(taskId);
  const ids = works.map(({ characterId }) => characterId);
  const [names, detentions] = await Promise.all([ids.length ? Characters.names(ids) : [], Detention.openOf(ids)]);
  const table = new Map(names.map(({ id, name }) => [id, name]));
  return works.map((work) => ({
    character: work.characterId,
    name: table.get(work.characterId) ?? Locale.text("unknown"),
    status: work.status,
    grade: work.grade,
    right: work.right,
    count: work.count,
    handedAt: work.handedAt,
    detention: detentions.find((entry) => entry.characterId === work.characterId && entry.taskId === taskId) ?? null,
  }));
}

async function desk(viewer, isWhole) {
  const subjects = await Subjects.taughtBy(viewer);
  if (!subjects.length) return null;
  const tasks = await describeTasks(subjects);
  const look = tasks.some(({ id }) => id === viewer.look) ? viewer.look : null;
  return {
    isStaff: await Subjects.isStaff(viewer.player),
    subjects: subjects.map(({ id }) => id),
    classes: CLASSES,
    weeks: Weeks.choices(Weeks.now()),
    grades: Marks.scale(),
    tasks,
    look,
    works: look === null ? [] : await worksOf(look),
    ...(isWhole ? { books: booksFor(subjects) } : {}),
  };
}

async function read(viewer, isWhole = false) {
  const { character } = viewer;
  const [own, teaching] = await Promise.all([student(character.id), desk(viewer, isWhole)]);
  return {
    me: { id: character.id, name: character.name },
    names: Object.fromEntries(Subjects.list().map(({ id, name }) => [id, name])),
    own,
    desk: teaching,
    rules: { tries: questions.tries, essayMin: essay.min, essayMax: essay.max, questionMax: rules.questionMax, remarkMax: rules.remarkMax, pointsPerWeek: points.perWeek, readFirst: questions.readFirst, timeZone: TIME_ZONE },
  };
}

module.exports = { read };
