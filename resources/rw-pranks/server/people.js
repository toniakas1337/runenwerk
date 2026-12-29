// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { catchers } = require("./config.js");
const { Locale, logError } = require("./base.js");

const Characters = Core.service("characters");
const Groups = Core.service("groups");
const Admin = Core.service("admin", ["isNoclip"]);
const House = Core.service("house", ["of"]);
const Jobs = Core.service("jobs", ["positions", "onDuty", "get"]);

const people = new Map();

async function read(player, character) {
  const [groups, positions, house] = await Promise.all([
    Groups.of(player),
    Core.has("jobs") ? Jobs.positions(player) : [],
    Core.has("house") ? House.of(character.id) : null,
  ]);
  const held = groups.map((row) => row.group);
  const jobs = positions.map((row) => row.job);
  return {
    id: character.id,
    name: character.name,
    house: house ? String(house).toLowerCase() : null,
    catchGroup: catchers.groups.find((group) => held.includes(group)) ?? "",
    catchJobs: catchers.jobs.filter((job) => jobs.includes(job)),
  };
}

async function refresh(player, character) {
  const person = await read(player, character);
  if (Characters.isActive(player, character.id)) people.set(character.id, person);
  return person;
}

async function refreshAll() {
  const active = Characters.sessions().filter((session) => session.character);
  await Promise.all(active.map(({ player, character }) => refresh(player, character).catch(logError)));
}

function role(player, person) {
  if (!person) return "";
  if (person.catchGroup) return person.catchGroup;
  if (!Core.has("jobs")) return "";
  return person.catchJobs.find((job) => !catchers.onlyOnDuty || Jobs.onDuty(player, job)) ?? "";
}

function isInvisible(player) {
  return Core.has("admin") && Admin.isNoclip(player) === true;
}

function roleName(id) {
  return Locale.table("roles.")[id] ?? (Core.has("jobs") ? Jobs.get(id)?.name : "") ?? "";
}

module.exports = {
  refresh,
  refreshAll,
  role,
  roleName,
  isInvisible,
  get: (characterId) => people.get(characterId) ?? null,
  forget: (characterId) => people.delete(characterId),
};
