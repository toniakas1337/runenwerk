// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { RESOURCE, logError, isOnline, tell, tellCharacter, announce } = require("./base.js");
const { Refusal } = require("./validate.js");
const { lesson: rules, flying } = require("./config.js");
const { SECOND_MS, MINUTE_MS, toDateTime } = require("./time.js");
const Curriculum = require("./curriculum.js");
const Records = require("./records.js");
const Timetable = require("./timetable.js");
const Practice = require("./practice.js");
const Flying = require("./flying.js");

const Characters = Core.service("characters");
const Db = Core.service("db");
const Locale = Core.locale(RESOURCE);

const CM_PER_METRE = 100;
const TICK_MS = rules.tickS * SECOND_MS;
const NEAR_CM = rules.nearM * CM_PER_METRE;
const AWAY_TICKS = 2;
const NONE = "none";

const runs = new Map();
const byTeacher = new Map();
const ending = new Set();
let isTicking = false;

function newParticipant({ characterId, name }) {
  return { characterId, name, seconds: 0, near: false, away: 0, practice: NONE, broom: "" };
}

function wholeSecond(ms) {
  return Math.floor(ms / SECOND_MS) * SECOND_MS;
}

function minutesOf(participant) {
  return Math.floor(participant.seconds / 60);
}

function isNear(player, teacher) {
  if (!isOnline(player) || !isOnline(teacher)) return false;
  const area = teacher.location()?.areaId;
  const here = player.position;
  const there = teacher.position;
  if (!area || !here || !there || player.location()?.areaId !== area) return false;
  return Math.hypot(here.x - there.x, here.y - there.y, here.z - there.z) <= NEAR_CM;
}

function runOf(teacherId) {
  return runs.get(byTeacher.get(teacherId)) ?? null;
}

function update(lessonId, characterId, change) {
  const run = runs.get(lessonId);
  const old = run?.participants.get(characterId);
  if (old) run.participants.set(characterId, { ...old, ...change });
}

function inClass(characterId) {
  const id = Number(characterId);
  return byTeacher.has(id) || [...runs.values()].some((run) => run.participants.get(id)?.near === true);
}

function takesPart(characterId) {
  return [...runs.values()].some((run) => run.participants.has(characterId));
}

async function start(character, id) {
  if (byTeacher.has(character.id)) throw new Refusal(Locale.text("lesson.alreadyHolding"));
  const lesson = await Timetable.own(character, id);
  const now = wholeSecond(Date.now());
  if (lesson.status !== "planned") throw new Refusal(Locale.text("lesson.cannotStart"));
  if (!(await Records.teaches(character.id, lesson.subject))) {
    throw new Refusal(Locale.text("lesson.noLongerTeaching", { subject: Curriculum.subjectName(lesson.subject) }));
  }
  if (now < lesson.start - rules.earlyMin * MINUTE_MS) {
    throw new Refusal(Locale.text("lesson.tooEarly", { minutes: rules.earlyMin }));
  }
  if (now > lesson.start + rules.lateMin * MINUTE_MS) throw new Refusal(Locale.text("lesson.tooLate"));

  const changed = await Db.query("UPDATE rw_school_lesson SET status = 'running', started_at = ? WHERE id = ? AND status = 'planned'", [
    toDateTime(now),
    lesson.id,
  ]);
  if (!changed.affectedRows) throw new Refusal(Locale.text("lesson.cannotStart"));
  const enrolled = await Timetable.participants(lesson.id);
  runs.set(lesson.id, {
    lesson: { ...lesson, status: "running", startedAt: now },
    since: now,
    tick: now,
    teacherAwaySince: 0,
    participants: new Map(enrolled.map((entry) => [entry.characterId, newParticipant(entry)])),
  });
  byTeacher.set(character.id, lesson.id);
  const notice = Locale.text("lesson.startingNotice", { teacher: lesson.teacherName, title: lesson.title, room: Curriculum.roomName(lesson.room) });
  for (const { characterId } of enrolled) tellCharacter(characterId, notice);
  console.info(`[${RESOURCE}] Lesson ${lesson.id} is running, ${enrolled.length} enrolments`);
  return Locale.text("lesson.started", { title: lesson.title });
}

async function enrol(character, student, id) {
  const lesson = await Timetable.enrol(character, student, id);
  runs.get(lesson.id)?.participants.set(character.id, newParticipant({ characterId: character.id, name: character.name }));
  return Locale.text("enrol.done", { title: lesson.title });
}

async function unenrol(character, id) {
  const lesson = await Timetable.unenrol(character, id);
  runs.get(lesson.id)?.participants.delete(character.id);
  if (lesson.subject === flying.subject) await Flying.takeLoanBroom(character.id).catch(logError);
  return Locale.text("enrol.undone", { title: lesson.title });
}

async function count(run, teacher, now) {
  const elapsed = Math.min(now - run.tick, 2 * TICK_MS) / SECOND_MS;
  for (const characterId of [...run.participants.keys()]) {
    const old = run.participants.get(characterId);
    if (!old) continue;
    const near = isNear(Characters.playerOf(characterId), teacher);
    const fresh = near ? { ...old, near, away: 0, seconds: old.seconds + elapsed } : { ...old, near, away: old.away + 1 };
    run.participants.set(characterId, fresh);
    if (minutesOf(fresh) === minutesOf(old)) continue;
    await Db.query("UPDATE rw_school_enrolment SET minutes = ? WHERE lesson_id = ? AND character_id = ?", [minutesOf(fresh), run.lesson.id, characterId]);
  }
}

function isStillRunning(id) {
  return runs.has(id) && !ending.has(id);
}

async function tendBroomOf(run, characterId) {
  const { id } = run.lesson;
  const participant = run.participants.get(characterId);
  if (participant?.near && !participant.broom) {
    const broom = await Flying.lend(Characters.playerOf(characterId), characterId, id);
    if (isStillRunning(id) && run.participants.has(characterId)) update(id, characterId, { broom });
    else if (broom === Flying.LOANED) await Flying.takeLoanBroom(characterId);
    return;
  }
  if (!participant?.broom || participant.away < AWAY_TICKS) return;
  if (participant.broom === Flying.LOANED) await Flying.takeLoanBroom(characterId);
  update(id, characterId, { broom: "" });
}

async function tendBrooms(run) {
  if (run.lesson.subject !== flying.subject || !Flying.isAvailable()) return;
  for (const characterId of [...run.participants.keys()]) {
    if (!isStillRunning(run.lesson.id)) return;
    await tendBroomOf(run, characterId).catch(logError);
  }
}

function dismiss(run, participant, counts) {
  const player = Characters.playerOf(participant.characterId);
  if (participant.practice === "running" && isOnline(player)) Practice.withdraw(player);
  if (run.lesson.kind === "exam") {
    tell(player, Locale.text("lesson.examEnded", { title: run.lesson.title }));
    return;
  }
  const wasPresent = counts && minutesOf(participant) >= rules.presentMin;
  tell(player, Locale.text(wasPresent ? "lesson.endedCounted" : "lesson.endedNotCounted", { title: run.lesson.title }), wasPresent ? "success" : "warning");
}

function reportPresence(lesson, participant) {
  const minutes = minutesOf(participant);
  if (lesson.kind === "exam" || minutes < rules.presentMin) return;
  const { id, teacherId, subject, topic, kind } = lesson;
  announce("rw:school:attended", { lessonId: id, characterId: participant.characterId, teacherId, subject, topic, kind, minutes });
}

async function close(run, now) {
  const id = run.lesson.id;
  const counts = now - run.since >= rules.minDurationMin * MINUTE_MS;
  if (counts) await Db.query("UPDATE rw_school_enrolment SET present = 1 WHERE lesson_id = ? AND minutes >= ?", [id, rules.presentMin]);
  await Db.query("UPDATE rw_school_lesson SET status = 'ended', ended_at = ? WHERE id = ?", [toDateTime(now), id]);
  runs.delete(id);
  byTeacher.delete(run.lesson.teacherId);
  const isFlyingLesson = run.lesson.subject === flying.subject;
  for (const participant of run.participants.values()) {
    dismiss(run, participant, counts);
    if (counts) reportPresence(run.lesson, participant);
    if (isFlyingLesson) await Flying.takeLoanBroom(participant.characterId).catch(logError);
  }
  console.info(`[${RESOURCE}] Lesson ${id} ended after ${Math.round((now - run.since) / MINUTE_MS)} minutes`);
}

async function end(id) {
  const run = runs.get(id);
  if (!run || ending.has(id)) return false;
  ending.add(id);
  try {
    await close(run, wholeSecond(Date.now()));
  } finally {
    ending.delete(id);
  }
  return true;
}

async function endOwn(character) {
  const run = runOf(character.id);
  if (!run) throw new Refusal(Locale.text("lesson.noneRunning"));
  if (!(await end(run.lesson.id))) throw new Refusal(Locale.text("lesson.alreadyEnding"));
  return Locale.text("lesson.ended", { title: run.lesson.title });
}

async function endInSubject(teacherId, subject) {
  const run = runOf(teacherId);
  if (!run || run.lesson.subject !== subject) return false;
  return end(run.lesson.id);
}

async function tend(id, now) {
  const run = runs.get(id);
  if (!run) return;
  const { lesson } = run;
  const teacher = Characters.playerOf(lesson.teacherId);
  const isOver = now >= lesson.start + (lesson.durationMin + rules.overrunMin) * MINUTE_MS;
  if (isOver) {
    await end(id);
    tell(teacher, Locale.text("lesson.timeUp", { title: lesson.title }));
    return;
  }
  if (!isOnline(teacher)) {
    const awaySince = run.teacherAwaySince || now;
    runs.set(id, { ...run, tick: now, teacherAwaySince: awaySince });
    if (now - awaySince >= rules.teacherAwayMin * MINUTE_MS) await end(id);
    return;
  }
  await count(run, teacher, now);
  if (!runs.has(id)) return;
  runs.set(id, { ...run, tick: now, teacherAwaySince: 0 });
  await tendBrooms(run);
}

async function tick() {
  if (isTicking) return;
  isTicking = true;
  try {
    const now = Date.now();
    await Timetable.cancelExpired(now).catch(logError);
    for (const id of [...runs.keys()]) await tend(id, now).catch(logError);
  } finally {
    isTicking = false;
  }
}

async function closeStale(lesson) {
  const enrolled = await Timetable.participants(lesson.id);
  const elapsed = Math.max(0, ...enrolled.map((entry) => entry.minutes));
  if (elapsed >= rules.minDurationMin) {
    await Db.query("UPDATE rw_school_enrolment SET present = 1 WHERE lesson_id = ? AND minutes >= ?", [lesson.id, rules.presentMin]);
  }
  const endedAt = (lesson.startedAt || lesson.start) + elapsed * MINUTE_MS;
  await Db.query("UPDATE rw_school_lesson SET status = 'ended', ended_at = ? WHERE id = ? AND status = 'running'", [toDateTime(endedAt), lesson.id]);
  console.info(`[${RESOURCE}] Lesson ${lesson.id} was still running at the start and has ended with ${elapsed} counted minutes`);
}

async function cleanUp() {
  for (const lesson of await Timetable.running()) await closeStale(lesson);
  await Timetable.cancelExpired();
}

function participantsOf(run) {
  return [...run.participants.values()].map((participant) => ({
    characterId: participant.characterId,
    name: participant.name,
    near: participant.near,
    minutes: minutesOf(participant),
    practice: participant.practice,
  }));
}

module.exports = {
  TICK_MS,
  NONE,
  isNear,
  runOf,
  update,
  inClass,
  takesPart,
  start,
  enrol,
  unenrol,
  endOwn,
  endInSubject,
  tick,
  cleanUp,
  participantsOf,
};
