// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const Db = Core.service("db");
const HousePoints = Core.service("housepoints", ["award"]);
const Chronicle = Core.service("chronicle", ["add"]);
const { RESOURCE, points: rules } = require("./config.js");
const { Locale, logError, run, tell } = require("./base.js");
const Detention = require("./detention.js");
const Marks = require("./marks.js");
const Subjects = require("./subjects.js");
const Tasks = require("./tasks.js");
const Works = require("./works.js");

const RETRY_BATCH = 50;

let line = Promise.resolve();

function inLine(task) {
  const next = line.then(task);
  line = next.catch(() => {});
  return next;
}

async function earned({ characterId, account }, { schoolYear, week }) {
  const rows = await Db.query(
    `SELECT COALESCE(SUM(w.points), 0) AS total FROM rw_homework_work w JOIN rw_homework_task t ON t.id = w.task_id
     WHERE (w.character_id = ? OR w.account = NULLIF(?, '')) AND t.school_year = ? AND t.week = ?`,
    [characterId, account, schoolYear, week],
  );
  return Number(rows[0].total);
}

async function amountFor(work, task) {
  if ((await Detention.openOf([work.characterId])).length) return 0;
  return Math.max(0, Math.min(Marks.pointsFor(work.grade), rules.perWeek - (await earned(work, task))));
}

function reasonFor({ subject, teacher }) {
  const values = { subject: Subjects.nameOf(subject), teacher };
  return teacher ? Locale.text("points.reasonBy", values) : Locale.text("points.reason", values);
}

async function pay(work, task, amount) {
  if (!amount) return false;
  return HousePoints.award(work.characterId, amount, {
    module: RESOURCE,
    reason: reasonFor(task),
    reference: `${RESOURCE}:${task.id}:${work.characterId}`,
  });
}

async function settle(taskId, characterId) {
  const [work, task] = await Promise.all([Works.get(taskId, characterId), Tasks.get(taskId)]);
  if (!task || work?.status !== "graded" || work.paidAt || !Core.has("housepoints")) return;
  const amount = work.points ?? (await amountFor(work, task));
  if (work.points === null) await Works.change(`points = ? ${Works.MINE} AND points IS NULL`, [amount, taskId, characterId]);
  const isPaid = await pay(work, task, amount);
  await Works.change(`paid_at = ? ${Works.MINE}`, [Date.now(), taskId, characterId]);
  if (isPaid) tell(characterId, Locale.plural("points.given", amount), "success");
}

function reward(taskId, characterId) {
  return inLine(() => settle(taskId, characterId)).catch(logError);
}

async function catchUp() {
  if (!Core.has("housepoints")) return;
  const rows = await Works.select(`WHERE status = 'graded' AND paid_at = 0 ORDER BY graded_at LIMIT ${RETRY_BATCH}`, []);
  for (const { taskId, characterId } of rows) await reward(taskId, characterId);
}

function remember(characterId, { chapterTitle, bookTitle }) {
  if (!Core.has("chronicle")) return;
  run(() => Chronicle.add(characterId, { module: RESOURCE, kind: "homework", key: "chronicle.first", values: { chapter: chapterTitle, title: bookTitle }, mark: "first" }));
}

module.exports = { reward, catchUp, remember };
