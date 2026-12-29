// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const HmpPvp = Imports.get("hmp-pvp");

const FIELDS = [
  ["allow", "allow"],
  ["damage", "damage"],
  ["minHealth", "minHp"],
];

function shapeVerdict(verdict) {
  if (verdict === null || typeof verdict !== "object") return verdict;
  return Object.fromEntries(FIELDS.filter(([field]) => verdict[field] !== undefined).map(([field, name]) => [name, verdict[field]]));
}

function registerRule({ id, module, priority, decide }) {
  return HmpPvp.policy.register({
    id,
    resource: module,
    priority,
    decide: (hit) => shapeVerdict(decide({ attacker: hit.casterId, victim: hit.victimId, spell: hit.spell, damage: hit.damage })),
  });
}

function isOpen() {
  return HmpPvp.mode.isLethal();
}

function setOpen(on, { module, reason }) {
  return HmpPvp.mode.setLethal(on === true, { resource: module, reason });
}

module.exports = { registerRule, isOpen, setOpen };
