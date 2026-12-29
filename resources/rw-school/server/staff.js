// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { RESOURCE, logError, tell } = require("./base.js");
const { Refusal, readInt, demand } = require("./validate.js");
const { YEARS, flying, subjects, topics } = require("./config.js");
const Curriculum = require("./curriculum.js");
const Places = require("./places.js");
const Records = require("./records.js");
const Lesson = require("./lesson.js");
const Timetable = require("./timetable.js");
const Flying = require("./flying.js");

const Characters = Core.service("characters");
const Permissions = Core.service("permissions");
const Locale = Core.locale(RESOURCE);

const PERMISSION = "school";
const LOOKS_MAX = 64;
const LOOK = /^[A-Za-z0-9_]{1,48}$/;

let looks = [];

async function can(player) {
  if (!Core.has("permissions")) return false;
  try {
    return (await Permissions.can(player, PERMISSION)) === true;
  } catch (err) {
    logError(err);
    return false;
  }
}

function readSwitch(value) {
  return demand(typeof value === "boolean" ? value : null, Locale.text("staff.switchMissing"));
}

function findTarget(characterId) {
  const player = Number.isInteger(characterId) ? Characters.playerOf(characterId) : null;
  const character = player ? Characters.active(player) : null;
  if (!character || character.id !== characterId) throw new Refusal(Locale.text("staff.notPresent"));
  return { player, character };
}

function describeRemoval(who, hasEnded, cancelled, values) {
  const group = `staff.teachingOff.${who}`;
  if (!cancelled) return Locale.text(hasEnded ? `${group}.ended` : `${group}.plain`, values);
  return Locale.plural(hasEnded ? `${group}.endedCancelled` : `${group}.cancelled`, cancelled, values);
}

async function setTeaching(player, character, data) {
  const target = findTarget(data.characterId);
  const subject = demand(Curriculum.subject(data.subject), Locale.text("common.unknownSubject"));
  const values = { name: target.character.name, subject: subject.name };
  if (readSwitch(data.on)) {
    await Records.addTeaching(target.character, subject.id, character.name);
    tell(target.player, Locale.text("staff.teachingOn.target", values), "success");
    return Locale.text("staff.teachingOn.actor", values);
  }
  if (!(await Records.removeTeaching(target.character.id, subject.id))) throw new Refusal(Locale.text("staff.notTeaching", values));
  const hasEnded = await Lesson.endInSubject(target.character.id, subject.id);
  const cancelled = await Timetable.cancelSubject(target.character.id, subject.id);
  tell(target.player, describeRemoval("target", hasEnded, cancelled, values));
  return describeRemoval("actor", hasEnded, cancelled, values);
}

async function setYear(player, character, data) {
  const target = findTarget(data.characterId);
  const year = demand(readInt(data.year, 1, YEARS), Locale.text("common.chooseYear", { years: YEARS }));
  const old = await Records.get(target.character);
  await Records.setYear(target.character.id, year);
  tell(target.player, Locale.text("staff.yearSet.target", { year }));
  const reachesFlyingYear = (old.graduated || old.year < flying.fromYear) && year >= flying.fromYear;
  if (reachesFlyingYear) await Flying.giveOwn(target.character.id);
  return Locale.text("staff.yearSet.actor", { name: target.character.name, year });
}

async function setTopic(player, character, data) {
  const target = findTarget(data.characterId);
  const topic = demand(Curriculum.topic(data.topic), Locale.text("common.unknownTopic"));
  const values = { name: target.character.name, topic: topic.name };
  if (readSwitch(data.on)) {
    await Records.get(target.character);
    const isNew = await Records.learn(target.player, target.character, topic, "staff");
    if (isNew) tell(target.player, Locale.text("staff.topicOn.target", values), "success");
    return Locale.text(isNew ? "staff.topicOn.actor" : "staff.topicOn.known", values);
  }
  const wasKnown = await Records.forget(target.player, target.character, topic);
  return Locale.text(wasKnown ? "staff.topicOff.actor" : "staff.topicOff.unknown", values);
}

function setPlace(player, character, data) {
  return Places.set(player, data.kind, data.name);
}

function removePlace(player, character, data) {
  return Places.remove(data.name);
}

function keepLooks(names) {
  if (looks.length || !Array.isArray(names)) return;
  const good = names.filter((name) => typeof name === "string" && LOOK.test(name)).slice(0, LOOKS_MAX);
  if (!good.length) return;
  looks = [...new Set(good)].sort();
  console.info(`[${RESOURCE}] Learning game looks of the game (${looks.length}): ${looks.join(", ")}`);
}

async function state() {
  const present = Characters.sessions().filter((session) => session.character);
  const [records, teachers] = await Promise.all([Records.many(present.map((session) => session.character.id)), Records.teachers()]);
  const subjectsOf = (characterId) => teachers.find((teacher) => teacher.characterId === characterId)?.subjects ?? [];
  return {
    section: "staff",
    characters: present.map(({ character }) => {
      const record = records.find((entry) => entry.characterId === character.id);
      return {
        characterId: character.id,
        name: character.name,
        year: record?.year ?? 1,
        graduated: record?.graduated ?? false,
        subjects: subjectsOf(character.id),
      };
    }),
    teachers,
    subjects: subjects.map(({ id, name }) => ({ id, name })),
    topics: topics.map(({ id, name, subject, year }) => ({ id, name, subject, year })),
    places: Places.list(),
    looks,
  };
}

const ACTIONS = [
  ["staff:teaching", setTeaching],
  ["staff:year", setYear],
  ["staff:topic", setTopic],
  ["staff:place:set", setPlace],
  ["staff:place:delete", removePlace],
];

module.exports = { ACTIONS, can, state, keepLooks, setYear, setTopic, setTeaching };
