// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const Library = Core.service("library");
const { questions: rules } = require("./config.js");
const { Locale, refuse } = require("./base.js");
const Works = require("./works.js");

const MINUTE_MS = 60000;

const sheets = new Map();

function keyOf({ taskId, characterId }) {
  return `${characterId}:${taskId}`;
}

function shuffle(list) {
  const mixed = [...list];
  for (let index = mixed.length - 1; index > 0; index -= 1) {
    const other = Math.floor(Math.random() * (index + 1));
    [mixed[index], mixed[other]] = [mixed[other], mixed[index]];
  }
  return mixed;
}

function deal(task) {
  const asked = Library.questions(task.book, task.chapter);
  return shuffle(asked.map(({ ask, answers }, place) => ({ place, ask, answers: shuffle(answers.map((text, source) => ({ source, text }))) })));
}

function demandTry(work) {
  if (work.tries >= rules.tries) refuse("questions.noTries");
  const rest = work.pausedUntil - Date.now();
  if (rest > 0) refuse("questions.paused", { time: Locale.plural("questions.minutes", Math.ceil(rest / MINUTE_MS)) });
}

function begin(work, task) {
  demandTry(work);
  const key = keyOf(work);
  if (!sheets.has(key)) sheets.set(key, deal(task));
  const sheet = sheets.get(key);
  if (!sheet.length) refuse("questions.none");
  return sheet.map(({ ask, answers }) => ({ ask, answers: answers.map(({ text }) => text) }));
}

async function answer(work, task, picks) {
  const sheet = sheets.get(keyOf(work)) ?? refuse("questions.again");
  demandTry(work);
  const isWhole = Array.isArray(picks) && picks.length === sheet.length && picks.every((pick, index) => Number.isInteger(pick) && Object.hasOwn(sheet[index].answers, pick));
  if (!isWhole) refuse("questions.incomplete");
  const sources = new Map(sheet.map(({ place, answers }, index) => [place, answers[picks[index]].source]));
  const checked = Library.check(task.book, task.chapter, sheet.map((_, place) => sources.get(place)));
  const right = checked.filter(Boolean).length;
  if (!(await Works.answer(work, { right, count: sheet.length, pausedUntil: Date.now() + rules.pauseMs }))) refuse("notOpen");
  sheets.delete(keyOf(work));
  return { right, count: sheet.length, marks: sheet.map(({ place }) => checked[place]) };
}

function forget(characterId) {
  for (const key of sheets.keys()) if (key.startsWith(`${characterId}:`)) sheets.delete(key);
}

module.exports = { begin, answer, forget };
