// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { RESOURCE, plays, tell } = require("./base.js");
const { Refusal, demand } = require("./validate.js");
const { selfStudy: rules } = require("./config.js");
const { toDay } = require("./time.js");
const Curriculum = require("./curriculum.js");
const Places = require("./places.js");
const Records = require("./records.js");
const Practice = require("./practice.js");

const Db = Core.service("db");
const Locale = Core.locale(RESOURCE);

const KINDS = ["spell", "recipe", "knowledge"];

async function readDay(characterId, day) {
  const rows = await Db.query("SELECT attempts, learned FROM rw_school_self_study WHERE character_id = ? AND day = ?", [characterId, day]);
  return { attempts: Number(rows[0]?.attempts ?? 0), hasLearned: Number(rows[0]?.learned ?? 0) === 1 };
}

function isOffered(topic) {
  return KINDS.includes(topic.kind) && !Curriculum.isSecret(topic.subject);
}

function missing(student, learned) {
  if (student.graduated) return [];
  const known = learned.map((entry) => entry.topic);
  return Curriculum.topicsOfYear(student.year).filter((topic) => isOffered(topic) && !known.includes(topic.id));
}

async function state(player, student) {
  const [today, learned] = await Promise.all([readDay(student.characterId, toDay(Date.now())), Records.learned(student.characterId)]);
  return {
    section: "studyDesk",
    atDesk: Places.isAt(player, "studyDesk"),
    attempts: today.attempts,
    attemptsPerDay: rules.attemptsPerDay,
    learnedToday: today.hasLearned,
    topics: missing(student, learned).map(({ id, name, kind, subject }) => ({ id, name, kind, subject, subjectName: Curriculum.subjectName(subject) })),
  };
}

function describeFailure(attempts) {
  const left = rules.attemptsPerDay - attempts;
  if (left <= 0) return Locale.text("selfStudy.failedNoneLeft");
  return Locale.plural("selfStudy.failedLeft", left);
}

async function finish(player, character, topic, day, results, last) {
  if (!results.length || last === "error") {
    await Db.query("UPDATE rw_school_self_study SET attempts = GREATEST(attempts - 1, 0) WHERE character_id = ? AND day = ?", [character.id, day]);
    tell(player, Locale.text("selfStudy.notStarted"), "warning");
    return;
  }
  const hasPassed = results.length === rules.rounds && results.every((status) => status === "completed");
  if (!hasPassed) {
    tell(player, describeFailure((await readDay(character.id, day)).attempts), "warning");
    return;
  }
  await Records.learn(player, character, topic, "selfStudy");
  await Db.query("UPDATE rw_school_self_study SET learned = 1 WHERE character_id = ? AND day = ?", [character.id, day]);
  tell(player, Locale.text("practice.learned", { topic: topic.name }), "success");
}

async function check(player, character, student, topic, day) {
  if (student.graduated) throw new Refusal(Locale.text("common.graduated"));
  if (!Places.isAt(player, "studyDesk")) throw new Refusal(Locale.text("selfStudy.notAtDesk"));
  if (Practice.isBusy(player.id)) throw new Refusal(Locale.text("practice.busy"));
  if (topic.year !== student.year || !isOffered(topic)) throw new Refusal(Locale.text("selfStudy.notLearnable"));
  if (await Records.knows(character.id, topic.id)) throw new Refusal(Locale.text("selfStudy.alreadyKnown"));
  const today = await readDay(character.id, day);
  if (today.hasLearned) throw new Refusal(Locale.text("selfStudy.enoughToday"));
  if (today.attempts >= rules.attemptsPerDay) throw new Refusal(Locale.text("selfStudy.noAttemptsLeft"));
}

async function start(player, character, data) {
  const student = await Records.get(character);
  const topic = demand(Curriculum.topic(data.topic), Locale.text("common.unknownTopic"));
  const day = toDay(Date.now());
  await check(player, character, student, topic, day);
  await Db.query(
    "INSERT INTO rw_school_self_study (character_id, day, attempts, learned) VALUES (?, ?, 1, 0) ON DUPLICATE KEY UPDATE attempts = attempts + 1",
    [character.id, day],
  );
  if (!plays(player, character.id)) return "";
  Practice.series(player, character, {
    rounds: rules.rounds,
    build: (round) => Practice.forTopic(topic, "selfStudy", round, rules.rounds),
    continues: (status) => status === "completed",
    onEnd: (results, last) => finish(player, character, topic, day, results, last),
  });
  return Locale.plural("selfStudy.started", rules.rounds);
}

module.exports = { state, start };
