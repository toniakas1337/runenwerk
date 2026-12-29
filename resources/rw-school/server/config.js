// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const DEFAULTS = require("./defaults.js");
const { RESOURCE } = require("./base.js");
const { toDay, toMs } = require("./time.js");

const Locale = Core.locale(RESOURCE);

const YEARS = 7;
const KEY = /^[a-z0-9]{1,10}$/;
const DATE = /^\d{4}-\d\d-\d\d$/;
const ID = /^[a-z0-9_]{1,32}$/;
const TOPIC_ID = /^[a-z0-9_]{1,48}$/;
const CATALOGUE_NAME = /^[A-Za-z0-9_]{1,48}$/;
const KINDS = ["spell", "recipe", "knowledge", "flight"];
const NAME_MAX = 80;
const ROOM_MAX = 60;
const FIELD = 1024;
const PATH = { points: [3, 65], length: [800, 4000], checkpoints: 16, spacing: 100, window: [10, 400], stroke: [8, 160], buttons: 4 };
const CHASER_MAX = 30;
const MIN_MAX_S = 60;
const LESSON = {
  maxSeats: [1, 200],
  planAheadDays: [1, 60],
  earlyMin: [0, 120],
  lateMin: [1, 240],
  overrunMin: [0, 240],
  nearM: [1, 500],
  tickS: [5, 600],
  presentMin: [1, 480],
  minDurationMin: [0, 480],
  teacherAwayMin: [1, 120],
};

const raw = Core.config(RESOURCE, DEFAULTS);

function read(source, path) {
  return path.split(".").reduce((value, part) => value?.[part], source);
}

function warn(path, what) {
  console.warn(`[${RESOURCE}] The setting ${path} ${what}.`);
}

function pick(path, isValid) {
  const value = read(raw, path);
  if (isValid(value)) return value;
  warn(path, "is not usable, the default applies");
  return read(DEFAULTS, path);
}

function sieve(path, isValid) {
  const entries = read(raw, path);
  const good = Array.isArray(entries) ? entries.filter((entry, index) => isValid(entry, index, entries)) : [];
  if (!good.length) {
    warn(path, "contains nothing usable, the default applies");
    return read(DEFAULTS, path);
  }
  if (good.length < entries.length) warn(path, `contains unusable entries, ${entries.length - good.length} of ${entries.length} are dropped`);
  return good;
}

function number(from, to) {
  return (value) => typeof value === "number" && value >= from && value <= to;
}

function int(from, to) {
  return (value) => Number.isInteger(value) && value >= from && value <= to;
}

function text(longest) {
  return (value) => typeof value === "string" && value.trim().length > 0 && value.length <= longest;
}

function optionalText(longest) {
  return (value) => value === undefined || text(longest)(value);
}

function list(isValid) {
  return (value) => Array.isArray(value) && value.length > 0 && value.every(isValid);
}

function isFirst(entry, index, all) {
  return all.findIndex((other) => other?.id === entry.id) === index;
}

function isDate(value) {
  return typeof value === "string" && DATE.test(value) && toDay(toMs(value)) === value;
}

function isSchoolYear(schoolYear) {
  if (!isDate(schoolYear?.start) || !int(2, 52)(schoolYear.weeks)) return false;
  if (!int(1, schoolYear.weeks - 1)(schoolYear.termWeeks)) return false;
  return int(1, (schoolYear.weeks - schoolYear.termWeeks) * 7)(schoolYear.examDays);
}

function isSubject(subject, index, all) {
  return ID.test(subject?.id ?? "") && optionalText(NAME_MAX)(subject.name) && isFirst(subject, index, all);
}

function isRoom(room, index, all) {
  return ID.test(room?.id ?? "") && optionalText(ROOM_MAX)(room.name) && isFirst(room, index, all);
}

function isTopic(subjects) {
  const known = subjects.map((subject) => subject.id);
  return (topic, index, all) => {
    if (!TOPIC_ID.test(topic?.id ?? "") || !optionalText(NAME_MAX)(topic.name) || !KINDS.includes(topic.kind)) return false;
    if (!known.includes(topic.subject) || !int(1, YEARS)(topic.year)) return false;
    if (topic.kind === "spell" && !CATALOGUE_NAME.test(topic.spell ?? "")) return false;
    return isFirst(topic, index, all);
  };
}

function lengthOf(path) {
  return path.slice(1).reduce((sum, [x, y], index) => sum + Math.hypot(x - path[index][0], y - path[index][1]), 0);
}

function isPoint(point) {
  return Array.isArray(point) && point.length === 2 && point.every(number(0, FIELD));
}

function isOnPath(at) {
  return typeof at === "number" && at > 0 && at < 1;
}

function isCheckpoint(distance) {
  return (checkpoint, index, all) => {
    if (!isOnPath(checkpoint?.at) || !int(1, PATH.buttons)(checkpoint.button)) return false;
    if (index > 0 && !((checkpoint.at - all[index - 1]?.at) * distance >= PATH.spacing)) return false;
    return Array.isArray(checkpoint.window) && checkpoint.window.length === 2 && checkpoint.window.every(number(...PATH.window));
  };
}

function isPath(entry, index, all) {
  if (!ID.test(entry?.id ?? "") || !isFirst(entry, index, all)) return false;
  if (!Array.isArray(entry.path) || !int(...PATH.points)(entry.path.length) || !entry.path.every(isPoint)) return false;
  const distance = lengthOf(entry.path);
  if (!number(...PATH.length)(distance)) return false;
  if (!Array.isArray(entry.checkpoints) || entry.checkpoints.length > PATH.checkpoints || !entry.checkpoints.every(isCheckpoint(distance))) return false;
  return int(1, PATH.buttons)(entry.finalButton) && number(...PATH.stroke)(entry.stroke);
}

function readLesson() {
  const limits = Object.entries(LESSON).map(([name, [from, to]]) => [name, pick(`lesson.${name}`, number(from, to))]);
  return { durations: pick("lesson.durations", list(int(5, 480))), ...Object.fromEntries(limits) };
}

function readExam() {
  const grades = pick("exam.grades", list((grade) => typeof grade === "string" && grade.length === 1));
  return { rounds: pick("exam.rounds", int(1, 16)), attempts: pick("exam.attempts", int(1, 20)), grades };
}

function readPromotion(grades) {
  const passed = read(raw, "promotion.passed");
  const isGood = Array.isArray(passed) && passed.length > 0 && passed.every((grade) => grades.includes(grade));
  if (!isGood) warn("promotion.passed", "does not match the grades, only the best grade passes");
  return {
    lessonsPerTerm: pick("promotion.lessonsPerTerm", int(0, 50)),
    passed: isGood ? passed : grades.slice(0, 1),
  };
}

function readHomework() {
  return { weight: pick("homework.weight", number(0, 1)), maxSteps: pick("homework.maxSteps", int(0, 5)), least: pick("homework.least", int(1, 50)) };
}

function readFlying(subjects) {
  return {
    subject: pick("flying.subject", (value) => subjects.some((subject) => subject.id === value)),
    loanBroom: pick("flying.loanBroom", text(64)),
    ownBroom: pick("flying.ownBroom", text(64)),
    fromYear: pick("flying.fromYear", int(1, YEARS)),
  };
}

function nameOf(group, { id, name }) {
  return name ?? Locale.text(`${group}.${id}`);
}

function shapeSubject(subject) {
  return { id: subject.id, name: nameOf("subjects", subject), compulsory: subject.compulsory === true, secret: subject.secret === true };
}

function shapeTopic(topic) {
  const { id, kind, subject, year, spell, item } = topic;
  return { id, name: nameOf("topics", topic), kind, subject, year, spell: spell ?? "", item: item ?? "" };
}

function shapeRoom(room) {
  return { id: room.id, name: nameOf("rooms", room) };
}

const subjects = sieve("subjects", isSubject).map(shapeSubject);
const exam = readExam();

module.exports = {
  YEARS,
  key: pick("key", (value) => typeof value === "string" && KEY.test(value)),
  schoolYear: pick("schoolYear", isSchoolYear),
  promotion: readPromotion(exam.grades),
  homework: readHomework(),
  lesson: readLesson(),
  difficulty: {
    lesson: pick("difficulty.lesson", number(0.5, CHASER_MAX)),
    selfStudy: pick("difficulty.selfStudy", number(0.5, CHASER_MAX)),
    exam: pick("difficulty.exam", number(0.5, CHASER_MAX)),
  },
  practice: { minS: pick("practice.minS", number(0, MIN_MAX_S)) },
  selfStudy: {
    rounds: pick("selfStudy.rounds", int(1, 16)),
    attemptsPerDay: pick("selfStudy.attemptsPerDay", int(1, 50)),
  },
  exam,
  flying: readFlying(subjects),
  rooms: sieve("rooms", isRoom).map(shapeRoom),
  subjects,
  topics: sieve("topics", isTopic(subjects)).map(shapeTopic),
  paths: sieve("paths", isPath),
};
