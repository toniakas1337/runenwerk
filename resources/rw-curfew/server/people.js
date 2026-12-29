// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { exempt, catchers } = require("./config.js");
const { Locale, logError } = require("./base.js");

const Characters = Core.service("characters");
const Groups = Core.service("groups");
const Admin = Core.service("admin", ["isNoclip"]);
const House = Core.service("house", ["of"]);
const Jobs = Core.service("jobs", ["positions", "onDuty", "get"]);
const Permissions = Core.service("permissions", ["roles"]);
const School = Core.service("school", ["year"]);

const GRADUATED = 8;

const people = new Map();

async function readRoles(player) {
  return exempt.staff === "always" && Core.has("permissions") ? Permissions.roles(player) : [];
}

async function read(player, character) {
  const [groups, positions, year, house, roles] = await Promise.all([
    Groups.of(player),
    Core.has("jobs") ? Jobs.positions(player) : [],
    Core.has("school") ? School.year(character.id) : null,
    Core.has("house") ? House.of(character.id) : null,
    readRoles(player),
  ]);
  const held = groups.map((row) => row.group);
  const jobs = positions.map((row) => row.job);
  const isExempt =
    year === GRADUATED || roles.length > 0 || exempt.groups.some((group) => held.includes(group)) || exempt.jobs.some((job) => jobs.includes(job));
  return {
    id: character.id,
    name: character.name,
    house: house ? String(house).toLowerCase() : null,
    isExempt,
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
  return person.catchJobs.find((job) => !catchers.onlyOnDuty || Jobs.onDuty(player, job)) ?? "";
}

function isInvisible(player) {
  return exempt.staff === "noclip" && Core.has("admin") && Admin.isNoclip(player) === true;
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
