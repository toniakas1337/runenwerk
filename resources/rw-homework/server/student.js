// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const Library = Core.service("library");
const { questions: rules } = require("./config.js");
const { Locale, refuse, tell } = require("./base.js");
const { readDraft, readEssay } = require("./words.js");
const Handing = require("./handing.js");
const Quiz = require("./quiz.js");
const Subjects = require("./subjects.js");
const Tasks = require("./tasks.js");
const Works = require("./works.js");

async function demandOpen({ character }, id) {
  const task = (await Tasks.get(id)) ?? refuse("gone");
  const work = (await Works.get(task.id, character.id)) ?? refuse("gone");
  if (work.status !== "open" || task.status !== "open") refuse("notOpen");
  if (task.dueAt <= Date.now()) refuse("tooLate");
  return { task, work };
}

async function questions(viewer, { task: id }) {
  const { task, work } = await demandOpen(viewer, id);
  if (rules.readFirst && !(await Library.isRead(work.characterId, task.book, task.chapter))) refuse("questions.readFirst");
  return { quiz: { task: task.id, questions: Quiz.begin(work, task) } };
}

async function answer(viewer, { task: id, picks }) {
  const { task, work } = await demandOpen(viewer, id);
  return { result: { task: task.id, ...(await Quiz.answer(work, task, picks)) } };
}

async function draft(viewer, { task: id, text }) {
  if (Number.isInteger(id)) await Works.draft(id, viewer.character.id, readDraft(text));
}

async function hand(viewer, { task: id, text }) {
  const { task, work } = await demandOpen(viewer, id);
  if (!Handing.isAnswered(work, task)) refuse("questions.first");
  if (!(await Handing.hand(work, task, task.question ? readEssay(text) : ""))) refuse("notOpen");
  if (task.question && task.teacherId) tell(task.teacherId, Locale.text("notice.handed", { name: viewer.character.name, subject: Subjects.nameOf(task.subject) }), "success");
  return { text: Locale.text(task.question ? "handed.waits" : "handed.done") };
}

module.exports = { demandOpen, draft, ACTIONS: { questions, answer, hand } };
