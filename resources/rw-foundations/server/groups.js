// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const HmpCore = Imports.get("hmp-core");

function shape(group) {
  return { group: group.key, grade: group.grade, module: String(group.metadata?.source ?? "") };
}

async function has(player, group) {
  if (!HmpCore.sessions.get(player)) return false;
  return HmpCore.groups.has(player, group);
}

async function of(player) {
  if (!HmpCore.sessions.get(player)) return [];
  return (await HmpCore.groups.effective(player)).map(shape);
}

async function set(characterId, group, grade, module) {
  await HmpCore.groups.setCharacter(characterId, group, grade, { source: module });
}

function remove(characterId, group) {
  return HmpCore.groups.removeCharacter(characterId, group);
}

async function ofAccount(accountId) {
  return (await HmpCore.groups.listAccount(accountId)).map(shape);
}

async function setAccount(accountId, group, grade, module) {
  await HmpCore.groups.setAccount(accountId, group, grade, { source: module });
}

function removeAccount(accountId, group) {
  return HmpCore.groups.removeAccount(accountId, group);
}

module.exports = { has, of, set, remove, ofAccount, setAccount, removeAccount };
