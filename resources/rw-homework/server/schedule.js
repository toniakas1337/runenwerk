// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const Library = Core.service("library");
const { RESOURCE, calendar: rules, essay, missed } = require("./config.js");
const { Locale, Refusal, logError, tell } = require("./base.js");
const { readEssay } = require("./words.js");
const Handing = require("./handing.js");
const Marks = require("./marks.js");
const Rewards = require("./rewards.js");
const Roster = require("./roster.js");
const Subjects = require("./subjects.js");
const Tasks = require("./tasks.js");
const Weeks = require("./weeks.js");
const Works = require("./works.js");

const CLASSES = [1, 2, 3, 4, 5, 6, 7];

let line = Promise.resolve();

function inLine(task) {
  const next = line.then(task);
  line = next.catch(() => {});
  return next;
}

function finalText(work, task) {
  if (!task.question) return "";
  try {
    return readEssay(work.essay);
  } catch (err) {
    if (err instanceof Refusal) return null;
    throw err;
  }
}

async function closeWork(work, task) {
  const isStudent = (await Roster.classOf(work.characterId)) === task.class && !(await Subjects.teachesAny(work.characterId));
  if (!isStudent) return Works.dropOne(task.id, work.characterId);
  const text = Handing.isComplete(work, task) ? finalText(work, task) : null;
  if (text !== null) return Handing.hand(work, task, text);
  if (task.dueAt - work.givenAt < missed.leastMs) return Works.dropOne(task.id, work.characterId);
  if (await Works.miss(task.id, work.characterId, { from: ["open"], now: Date.now() })) tell(work.characterId, Locale.text("notice.missedOne", { subject: Subjects.nameOf(task.subject) }), "warning");
  return undefined;
}

async function closeDue() {
  for (const task of await Tasks.due(Date.now())) {
    const open = (await Works.ofTask(task.id)).filter(({ status }) => status === "open");
    for (const work of open) await closeWork(work, task);
    await Tasks.setStatus(task.id, "closed");
  }
}

async function gradeWaiting() {
  const now = Date.now();
  for (const work of await Works.select("WHERE status = 'handed' AND handed_at <= ?", [now - essay.waitMs])) {
    const grade = Marks.fromAnswers(work.right, work.count);
    if (grade === null) await Works.excuse(work.taskId, work.characterId, { from: "handed", now });
    else if (await Works.grade(work.taskId, work.characterId, { grade, remark: "", by: "", now })) await Rewards.reward(work.taskId, work.characterId);
  }
}

function wantedFor(week) {
  return CLASSES.flatMap((year) =>
    Subjects.list(year)
      .filter(({ isCompulsory }) => isCompulsory || !rules.compulsoryOnly)
      .map(({ id }) => ({ subject: id, class: year, book: Library.books({ kind: "textbook", subject: id, year })[0] }))
      .filter(({ book }) => book?.chapters[week - 1]?.questions > 0),
  );
}

async function setFromCalendar() {
  const now = Date.now();
  const calendar = Weeks.now();
  const { schoolYear, week } = calendar;
  if (!rules.isOn || !schoolYear || now < Weeks.startOf(calendar, week) + rules.afterMs) return;
  const dueAt = Weeks.endOf(calendar, week);
  if (dueAt - now < rules.leastMs) return;
  const covered = await Tasks.covered(schoolYear, week);
  let added = 0;
  for (const { subject, class: year, book } of wantedFor(week)) {
    if (covered.has(`${subject}:${year}`)) continue;
    const task = { schoolYear, week, dueWeek: week, subject, class: year, book: book.id, chapter: week - 1, question: "", teacherId: null, teacher: "", setAt: now, dueAt };
    if (await Tasks.add(task, `${schoolYear}:${week}:${subject}:${year}`)) added += 1;
  }
  if (!added) return;
  console.info(`[${RESOURCE}] The calendar has set ${added} pieces of homework for week ${week}`);
  await Roster.handOut();
}

function tick() {
  return inLine(async () => {
    for (const step of [closeDue, gradeWaiting, setFromCalendar, Rewards.catchUp]) await step().catch(logError);
  });
}

module.exports = { inLine, tick };
