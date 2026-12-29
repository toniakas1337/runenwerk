// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { RESOURCE } = require("./base.js");
const { settle, demand } = require("./validate.js");
const { YEARS, subjects, topics } = require("./config.js");
const Records = require("./records.js");
const Staff = require("./staff.js");

const Characters = Core.service("characters");
const Locale = Core.locale(RESOURCE);

async function file(character) {
  const [record, learned, taught] = await Promise.all([
    Records.get(character),
    Records.learned(character.id),
    Promise.all(subjects.map(({ id }) => Records.teaches(character.id, id))),
  ]);
  const known = new Set(learned.map((entry) => entry.topic));
  return {
    year: record.year,
    years: YEARS,
    isGraduated: Boolean(record.graduated),
    topics: topics.map(({ id, name, subject, year }) => ({ id, name, subject, year, isLearned: known.has(id) })),
    subjects: subjects.map(({ id, name }, index) => ({ id, name, isTaught: taught[index] })),
  };
}

function asStaff(player, act, data) {
  return settle(async () => {
    demand((await Staff.can(player)) || null, Locale.text("common.noPermission"));
    const character = demand(Characters.active(player), Locale.text("common.noCharacter"));
    return act(player, character, data);
  });
}

module.exports = {
  file,
  setYear: (player, characterId, year) => asStaff(player, Staff.setYear, { characterId, year }),
  setTopic: (player, characterId, topic, on) => asStaff(player, Staff.setTopic, { characterId, topic, on }),
  setTeaching: (player, characterId, subject, on) => asStaff(player, Staff.setTeaching, { characterId, subject, on }),
};
