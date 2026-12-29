// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;

const Characters = Core.service("characters");
const Groups = Core.service("groups");

const RESOURCE = "rw-staff";
const ADMIN = "admin";
const ROLES = [
  { id: "lead", group: ADMIN, grade: 4 },
  { id: "administration", group: ADMIN, grade: 3 },
  { id: "moderation", group: ADMIN, grade: 2 },
  { id: "support", group: ADMIN, grade: 1 },
  { id: "gamemaster", group: "gamemaster", grade: 1 },
  { id: "development", group: "developer", grade: 1 },
];

const SUPPORT = ["view", "travel", "noclip", "freeze", "heal", "warn", "kick"];
const MODERATION = [...SUPPORT, "ban", "house", "prefect", "housepoints", "announce", "audit", "letters"];
const ADMINISTRATION = [...MODERATION, "jobs", "money", "inventory", "appearance", "spells", "environment", "world", "school", "restart"];
const PERMISSIONS = {
  support: SUPPORT,
  moderation: MODERATION,
  administration: ADMINISTRATION,
  lead: [...ADMINISTRATION, "staff", "reconcile"],
  gamemaster: ["view", "travel", "noclip", "heal", "housepoints", "announce", "environment", "jobs", "school"],
  development: ["view", "travel", "noclip", "environment", "world", "restart", "audit"],
};

const Locale = Core.locale(RESOURCE);

function find(id) {
  return ROLES.find((role) => role.id === String(id ?? "").toLowerCase()) ?? null;
}

function nameOf(id) {
  return Locale.text(`roles.${id}`);
}

function fromGroups(groups) {
  const grade = (group) => Math.max(-1, ...groups.filter((row) => row.group === group).map((row) => row.grade));
  const admin = ROLES.find((role) => role.group === ADMIN && grade(ADMIN) >= role.grade);
  const others = ROLES.filter((role) => role.group !== ADMIN && grade(role.group) >= role.grade);
  return [admin, ...others].filter(Boolean);
}

async function roles(player) {
  if (!Characters.session(player)?.account.isVerified) return [];
  return fromGroups(await Groups.of(player)).map(({ id }) => ({ id, name: nameOf(id) }));
}

async function of(player) {
  const own = await roles(player);
  return [...new Set(own.flatMap((role) => PERMISSIONS[role.id]))].sort();
}

async function can(player, permission) {
  return (await of(player)).includes(permission);
}

function groupsFrom(roleIds) {
  const groups = new Map();
  for (const role of roleIds.map(find).filter(Boolean)) {
    groups.set(role.group, Math.max(role.grade, groups.get(role.group) ?? 0));
  }
  return groups;
}

function all() {
  return ROLES.map(({ id }) => ({ id, name: nameOf(id), permissions: [...PERMISSIONS[id]] }));
}

module.exports = { groupsFrom, roles, of, can, all };
