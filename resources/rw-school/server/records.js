// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { RESOURCE, logError, plays, announce } = require("./base.js");
const { placeholders } = require("./tables.js");
const { toDateTime } = require("./time.js");
const Calendar = require("./calendar.js");
const Curriculum = require("./curriculum.js");

const Db = Core.service("db");
const Spells = Core.service("spells");

const GRADUATED = 8;

const known = new Map();

function shape(row) {
  return {
    characterId: Number(row.character_id),
    name: String(row.character_name),
    year: Number(row.year),
    graduated: Number(row.graduated) === 1,
    sinceSchoolYear: Number(row.since_school_year),
    sinceTerm: Number(row.since_term),
  };
}

async function read(characterId) {
  const rows = await Db.query(
    "SELECT character_id, character_name, year, graduated, since_school_year, since_term FROM rw_school_student WHERE character_id = ?",
    [characterId],
  );
  return rows.length ? shape(rows[0]) : null;
}

async function get(character) {
  if (known.get(character.id) !== character.name) {
    const { schoolYear, term } = Calendar.termAt();
    await Db.query(
      `INSERT INTO rw_school_student (character_id, character_name, year, graduated, since_school_year, since_term, created_at)
       VALUES (?, ?, 1, 0, ?, ?, ?)
       ON DUPLICATE KEY UPDATE character_name = VALUES(character_name)`,
      [character.id, character.name, schoolYear, term, toDateTime(Date.now())],
    );
    known.set(character.id, character.name);
  }
  const record = await read(character.id);
  if (!record) throw new Error(`The school record of character ${character.id} is missing`);
  return record;
}

async function many(characterIds) {
  if (!characterIds.length) return [];
  const rows = await Db.query(
    `SELECT character_id, character_name, year, graduated, since_school_year, since_term FROM rw_school_student
     WHERE character_id IN (${placeholders(characterIds)})`,
    characterIds,
  );
  return rows.map(shape);
}

async function students() {
  const rows = await Db.query(
    "SELECT character_id, character_name, year, graduated, since_school_year, since_term FROM rw_school_student WHERE graduated = 0 ORDER BY character_id",
  );
  return rows.map(shape);
}

async function year(characterId) {
  const record = await read(characterId);
  if (!record) return null;
  return record.graduated ? GRADUATED : record.year;
}

async function promote(characterId, oldYear, step) {
  const changed = await Db.query("UPDATE rw_school_student SET year = ?, graduated = ? WHERE character_id = ? AND year = ? AND graduated = 0", [
    step.year,
    step.graduated ? 1 : 0,
    characterId,
    oldYear,
  ]);
  return changed.affectedRows > 0;
}

async function setYear(characterId, newYear) {
  const { schoolYear, term } = Calendar.termAt();
  await Db.query("UPDATE rw_school_student SET year = ?, graduated = 0, since_school_year = ?, since_term = ? WHERE character_id = ?", [
    newYear,
    schoolYear,
    term,
    characterId,
  ]);
}

async function learned(characterId) {
  const rows = await Db.query("SELECT topic, kind, subject, year, via FROM rw_school_learned WHERE character_id = ?", [characterId]);
  return rows.map((row) => ({ topic: String(row.topic), kind: String(row.kind), subject: String(row.subject), year: Number(row.year), via: String(row.via) }));
}

async function knows(characterId, topicId) {
  const rows = await Db.query("SELECT 1 FROM rw_school_learned WHERE character_id = ? AND topic = ? LIMIT 1", [characterId, String(topicId)]);
  return rows.length > 0;
}

async function knowers(characterIds, topicId) {
  if (!characterIds.length) return [];
  const rows = await Db.query(
    `SELECT character_id FROM rw_school_learned WHERE topic = ? AND character_id IN (${placeholders(characterIds)})`,
    [topicId, ...characterIds],
  );
  return rows.map((row) => Number(row.character_id));
}

async function grant(player, character, topic) {
  if (!plays(player, character.id)) return;
  try {
    await Spells.grant(player, topic.spell, { module: RESOURCE, reason: `School: learned ${topic.name}` });
  } catch (err) {
    console.error(`[${RESOURCE}] The spell ${topic.spell} did not reach character ${character.id}, the next sync makes up for it.`);
    logError(err);
  }
}

async function learn(player, character, topic, via, lessonId = null) {
  const added = await Db.query(
    `INSERT IGNORE INTO rw_school_learned (character_id, topic, kind, subject, year, via, lesson_id, learned_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [character.id, topic.id, topic.kind, topic.subject, topic.year, via, lessonId, toDateTime(Date.now())],
  );
  if (topic.kind === "spell") await grant(player, character, topic);
  if (!added.affectedRows) return false;
  announce("rw:school:learned", { characterId: character.id, topic: topic.id, kind: topic.kind, subject: topic.subject, via });
  console.info(`[${RESOURCE}] Character ${character.id} (${character.name}) has learned ${topic.id} (${via})`);
  return true;
}

async function forget(player, character, topic) {
  const removed = await Db.query("DELETE FROM rw_school_learned WHERE character_id = ? AND topic = ?", [character.id, topic.id]);
  if (topic.kind === "spell" && plays(player, character.id)) {
    await Spells.revoke(player, topic.spell, { module: RESOURCE, reason: `School: took ${topic.name} away` });
  }
  return removed.affectedRows > 0;
}

async function sync(player, character) {
  const names = (await learned(character.id))
    .filter((entry) => entry.kind === "spell")
    .map((entry) => Curriculum.topic(entry.topic)?.spell)
    .filter(Boolean);
  if (!names.length || !plays(player, character.id)) return;
  const missing = await Spells.missing(player, names);
  for (const name of missing) {
    if (!plays(player, character.id)) return;
    await Spells.grant(player, name, { module: RESOURCE, reason: "School: sync of the learned spells" });
  }
  if (missing.length) console.info(`[${RESOURCE}] Character ${character.id}: ${missing.join(", ")} granted again`);
}

async function teachingSubjects(characterId) {
  const rows = await Db.query("SELECT subject FROM rw_school_teaching WHERE character_id = ? ORDER BY subject", [characterId]);
  return rows.map((row) => String(row.subject)).filter((subject) => Curriculum.subject(subject));
}

async function teaches(characterId, subject) {
  const rows = await Db.query("SELECT 1 FROM rw_school_teaching WHERE character_id = ? AND subject = ? LIMIT 1", [characterId, String(subject)]);
  return rows.length > 0;
}

async function teachers() {
  const rows = await Db.query("SELECT character_id, character_name, subject FROM rw_school_teaching ORDER BY character_name, subject");
  const byCharacter = new Map();
  for (const row of rows) {
    const characterId = Number(row.character_id);
    const previous = byCharacter.get(characterId) ?? { characterId, name: String(row.character_name), subjects: [] };
    byCharacter.set(characterId, { ...previous, subjects: [...previous.subjects, String(row.subject)] });
  }
  return [...byCharacter.values()];
}

async function addTeaching(character, subject, by) {
  await Db.query(
    `INSERT INTO rw_school_teaching (character_id, subject, character_name, set_by, set_at) VALUES (?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE character_name = VALUES(character_name), set_by = VALUES(set_by), set_at = VALUES(set_at)`,
    [character.id, subject, character.name, by, toDateTime(Date.now())],
  );
}

async function removeTeaching(characterId, subject) {
  const removed = await Db.query("DELETE FROM rw_school_teaching WHERE character_id = ? AND subject = ?", [characterId, subject]);
  return removed.affectedRows > 0;
}

module.exports = {
  GRADUATED,
  read,
  get,
  many,
  students,
  year,
  promote,
  setYear,
  learned,
  knows,
  knowers,
  learn,
  forget,
  sync,
  teachingSubjects,
  teaches,
  teachers,
  addTeaching,
  removeTeaching,
};
