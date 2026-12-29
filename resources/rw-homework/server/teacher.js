// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const Characters = Core.service("characters");
const Db = Core.service("db");
const Library = Core.service("library");
const { RESOURCE, teacher: rules } = require("./config.js");
const { Locale, refuse, run, accountOf, tell, announce, formatDate } = require("./base.js");
const { readQuestion, readRemark, readReason } = require("./words.js");
const Detention = require("./detention.js");
const Marks = require("./marks.js");
const Rewards = require("./rewards.js");
const Roster = require("./roster.js");
const Schedule = require("./schedule.js");
const Subjects = require("./subjects.js");
const Tasks = require("./tasks.js");
const Weeks = require("./weeks.js");
const Works = require("./works.js");

const CLASSES = 7;

async function demandSubject(viewer, subject) {
  if (!(await Subjects.taughtBy(viewer)).some(({ id }) => id === subject)) refuse("teacher.notYours");
}

async function demandTask(viewer, id) {
  const task = (await Tasks.get(id)) ?? refuse("gone");
  await demandSubject(viewer, task.subject);
  return task;
}

async function demandWork(viewer, { task: id, character }) {
  const task = await demandTask(viewer, id);
  const work = Number.isInteger(character) ? await Works.get(task.id, character) : null;
  return { task, work: work ?? refuse("gone") };
}

function refuseOwn({ player, character }, { characterId, account }) {
  if (characterId === character.id || (account && account === accountOf(player))) refuse("teacher.notSelf");
}

async function nameOf(characterId) {
  return (await Characters.names([characterId]))[0]?.name ?? "";
}

function readChapter(bookId, index) {
  const book = typeof bookId === "string" ? Library.book(bookId) : null;
  const chapter = Number.isInteger(index) ? book?.chapters[index] : null;
  if (!chapter?.questions) refuse("teacher.badChapter");
  return { book: book.id, chapter: index };
}

async function replaceCalendar(task) {
  for (const other of await Tasks.fromCalendar(task)) {
    if ((await Works.ofTask(other.id)).some(({ status, tries }) => status !== "open" || tries > 0)) continue;
    if (await Tasks.replace(other.id)) await Works.dropOpen(other.id);
  }
}

async function set(viewer, order) {
  const { character } = viewer;
  await demandSubject(viewer, order.subject);
  if (!Number.isInteger(order.class) || order.class < 1 || order.class > CLASSES) refuse("teacher.badClass");
  const chapter = readChapter(order.book, order.chapter);
  const calendar = Weeks.now();
  const due = Weeks.choices(calendar).find(({ week }) => week === order.week) ?? refuse("teacher.badWeek");
  const now = Date.now();
  if ((await Tasks.openOf(character.id, now)) >= rules.openMax) refuse("teacher.tooMany", { max: rules.openMax });
  const task = await Tasks.add({
    schoolYear: calendar.schoolYear,
    week: calendar.week,
    dueWeek: due.week,
    subject: order.subject,
    class: order.class,
    ...chapter,
    question: readQuestion(order.question),
    teacherId: character.id,
    teacher: character.name,
    setAt: now,
    dueAt: due.endsAt,
  });
  await replaceCalendar(task);
  run(() => Roster.handOut());
  announce("set", { taskId: task.id, teacherId: character.id, subject: task.subject, year: task.class, book: task.book, chapter: task.chapter, dueAt: task.dueAt });
  console.info(`[${RESOURCE}] Homework ${task.id} set by character ${character.id} (${character.name}): ${task.subject}, class ${task.class}, ${task.book} chapter ${task.chapter + 1}`);
  return { text: Locale.text("teacher.set", { year: task.class, date: formatDate(task.dueAt) }), look: task.id };
}

async function withdraw(viewer, order) {
  const task = await demandTask(viewer, order.task);
  if (task.status !== "open") refuse("notOpen");
  if ((await Works.ofTask(task.id)).some(({ status }) => status !== "open")) refuse("teacher.alreadyHanded");
  if (await Tasks.setStatus(task.id, "withdrawn")) await Works.dropOpen(task.id);
  console.info(`[${RESOURCE}] Homework ${task.id} withdrawn by character ${viewer.character.id}`);
  return { text: Locale.text("teacher.withdrawn"), look: null };
}

async function look(viewer, order) {
  return { look: (await demandTask(viewer, order.task)).id };
}

async function leaf(viewer, order) {
  const { task, work } = await demandWork(viewer, order);
  const name = await nameOf(work.characterId);
  return { sheet: { task: task.id, character: work.characterId, name, status: work.status, essay: work.handedAt > 0 ? work.essay : "", right: work.right, count: work.count, grade: work.grade, remark: work.remark, gradedBy: work.gradedBy, handedAt: work.handedAt } };
}

async function grade(viewer, order) {
  const { task, work } = await demandWork(viewer, order);
  refuseOwn(viewer, work);
  if (!Marks.isKnown(order.grade)) refuse("teacher.badGrade");
  const remark = readRemark(order.remark);
  if (!(await Works.grade(task.id, work.characterId, { grade: order.grade, remark, by: viewer.character.name, now: Date.now() }))) refuse("teacher.notHanded");
  await Rewards.reward(task.id, work.characterId);
  tell(work.characterId, Locale.text("notice.gradedOne", { subject: Subjects.nameOf(task.subject), grade: order.grade }), "success");
  return { text: Locale.text("teacher.graded", { name: await nameOf(work.characterId) }) };
}

async function miss(viewer, order) {
  const { task, work } = await demandWork(viewer, order);
  const done = await Works.miss(task.id, work.characterId, { from: ["handed", "graded"], remark: readRemark(order.remark), by: viewer.character.name, now: Date.now() });
  if (!done) refuse("teacher.notHanded");
  tell(work.characterId, Locale.text("notice.missedOne", { subject: Subjects.nameOf(task.subject) }), "warning");
  return { text: Locale.text("teacher.missed", { name: await nameOf(work.characterId) }) };
}

async function excuse(viewer, order) {
  const { task, work } = await demandWork(viewer, order);
  refuseOwn(viewer, work);
  if (!(await Works.excuse(task.id, work.characterId, { from: "missed", by: viewer.character.name, now: Date.now() }))) refuse("teacher.notMissed");
  return { text: Locale.text("teacher.excused", { name: await nameOf(work.characterId) }) };
}

async function detain(viewer, order) {
  const { task, work } = await demandWork(viewer, order);
  refuseOwn(viewer, work);
  if (work.status === "open") refuse("teacher.notHanded");
  if ((await Detention.openOf([work.characterId])).some(({ taskId }) => taskId === task.id)) refuse("teacher.detainedAlready");
  const reason = readReason(order.reason);
  await Detention.give({ characterId: work.characterId, taskId: task.id, reason, by: viewer.character.name });
  announce("detention", { characterId: work.characterId, teacherId: viewer.character.id, taskId: task.id, reason });
  tell(work.characterId, Locale.text("notice.detained", { name: viewer.character.name, reason }), "warning");
  console.info(`[${RESOURCE}] Detention for character ${work.characterId} by character ${viewer.character.id}, homework ${task.id}`);
  return { text: Locale.text("teacher.detained", { name: await nameOf(work.characterId) }) };
}

async function lift(viewer, order) {
  const detention = (await Detention.get(order.id)) ?? refuse("gone");
  await demandTask(viewer, detention.taskId);
  refuseOwn(viewer, (await Works.get(detention.taskId, detention.characterId)) ?? detention);
  if (!(await Detention.lift(detention.id, viewer.character.name))) refuse("gone");
  tell(detention.characterId, Locale.text("notice.lifted"), "success");
  return { text: Locale.text("teacher.lifted", { name: await nameOf(detention.characterId) }) };
}

async function remove(viewer, order) {
  if (!(await Subjects.isStaff(viewer.player))) refuse("teacher.notAllowed");
  const { task, work } = await demandWork(viewer, order);
  const reason = readReason(order.reason);
  if (!work.handedAt || !work.essay) refuse("teacher.noEssay");
  await Db.query("INSERT INTO rw_homework_removed (task_id, character_id, essay, reason, removed_by, account, removed_at) VALUES (?, ?, ?, ?, ?, ?, ?)", [
    task.id, work.characterId, work.essay, reason, viewer.character.name, String(viewer.player.accountId ?? ""), Date.now(),
  ]);
  await Works.clearEssay(task.id, work.characterId);
  console.info(`[${RESOURCE}] Essay of character ${work.characterId} for homework ${task.id} removed by account ${viewer.player.accountId}: ${reason}`);
  return { text: Locale.text("teacher.removed") };
}

function setInLine(viewer, order) {
  return Schedule.inLine(() => set(viewer, order));
}

module.exports = { ACTIONS: { set: setInLine, withdraw, look, leaf, grade, miss, excuse, detain, lift, remove } };
