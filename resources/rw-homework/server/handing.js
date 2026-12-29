// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const { essay: rules } = require("./config.js");
const { announce } = require("./base.js");
const { cleanText } = require("./words.js");
const Marks = require("./marks.js");
const Rewards = require("./rewards.js");
const Tasks = require("./tasks.js");
const Works = require("./works.js");

function isAnswered(work, task) {
  return work.tries > 0 || Tasks.describe(task).questions === 0;
}

function isComplete(work, task) {
  return isAnswered(work, task) && (!task.question || cleanText(work.essay).length >= rules.min);
}

async function hand(work, task, text) {
  const grade = Marks.fromAnswers(work.right, work.count);
  const isGraded = !task.question && grade !== null;
  if (!(await Works.hand(work, { essay: text, grade, isGraded, now: Date.now() }))) return false;
  announce("done", {
    characterId: work.characterId,
    taskId: task.id,
    subject: task.subject,
    year: task.class,
    book: task.book,
    chapter: task.chapter,
    grade: isGraded ? grade : null,
    hasEssay: Boolean(task.question),
  });
  Rewards.remember(work.characterId, Tasks.describe(task));
  if (isGraded) await Rewards.reward(task.id, work.characterId);
  return true;
}

module.exports = { isAnswered, isComplete, hand };
