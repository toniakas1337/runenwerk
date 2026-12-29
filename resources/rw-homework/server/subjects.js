// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const School = Core.service("school");
const Permissions = Core.service("permissions", ["can"]);
const { permission } = require("./config.js");

function list(year) {
  return School.subjects(year).filter(({ isSecret }) => !isSecret);
}

function nameOf(id) {
  return list().find((subject) => subject.id === id)?.name ?? id;
}

async function isStaff(player) {
  return permission !== "" && Core.has("permissions") && (await Permissions.can(player, permission)) === true;
}

async function teachesAny(characterId) {
  const answers = await Promise.all(list().map(({ id }) => School.teaches(characterId, id)));
  return answers.includes(true);
}

async function taughtBy({ player, character }) {
  const all = list();
  if (await isStaff(player)) return all;
  const answers = await Promise.all(all.map(({ id }) => School.teaches(character.id, id)));
  return all.filter((subject, index) => answers[index] === true);
}

module.exports = { list, nameOf, isStaff, teachesAny, taughtBy };
