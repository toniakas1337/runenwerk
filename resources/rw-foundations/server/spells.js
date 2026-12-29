// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const HmpSpells = Imports.get("hmp-spells");

function isLocked(player) {
  return HmpSpells.casting.isLocked(player);
}

function lock(player, { module, id, reason }) {
  return HmpSpells.casting.lock(player, { resource: module, id, reason });
}

function unlock(player, module, id) {
  return HmpSpells.casting.unlock(player, module, id);
}

function bonusLoadouts(player) {
  return HmpSpells.loadouts.get(player);
}

function loadout(player) {
  return HmpSpells.loadouts.getAssignments(player);
}

function setLoadout(player, sets, { module, reason }) {
  return HmpSpells.loadouts.setAssignments(player, sets, { resource: module, reason });
}

function registerRule({ id, module, priority, spells, bonusLoadouts: extraSets, group }) {
  return HmpSpells.rules.register({
    id,
    resource: module,
    priority,
    action: "allow",
    spells,
    bonusLoadouts: extraSets,
    match: { groups: [{ key: group }] },
  });
}

function grant(player, name, { module, reason }) {
  return HmpSpells.grants.grant(player, name, { resource: module, reason });
}

function revoke(player, name, { module, reason }) {
  return HmpSpells.grants.revoke(player, name, { resource: module, reason });
}

async function missing(player, names) {
  const granted = new Set(await HmpSpells.grants.list(player));
  return names.filter((name) => !granted.has(name) && !granted.has(HmpSpells.catalog.resolve(name)));
}

module.exports = { isLocked, lock, unlock, bonusLoadouts, loadout, setLoadout, registerRule, grant, revoke, missing };
