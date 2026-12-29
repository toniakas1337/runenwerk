// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const Characters = Core.service("characters");
const Groups = Core.service("groups");
const Meta = Core.service("meta");
const Spells = Core.service("spells");

const RESOURCE = "rw-duel";
const GROUP = "duelist";
const META_KEY = "rw-duel:previous";
const RULE = "duel-set";
const PRIORITY = 500;
const SETS = 4;
const SLOTS = 4;
const DUEL_SET = 1;
const CONTEXT = { module: RESOURCE, reason: "duel" };

const queues = new Map();
let duelSlots = [];

function emptySets() {
  return Array.from({ length: SETS }, () => Array(SLOTS).fill(null));
}

function withSet(sets, set, slots) {
  return sets.map((old, number) => (number === set ? [...slots] : [...old]));
}

function readStored(raw) {
  const set = Number(raw?.set);
  const slots = raw?.slots;
  if (!Number.isInteger(set) || set < 0 || set >= SETS) return null;
  if (!Array.isArray(slots) || slots.length !== SLOTS) return null;
  if (!slots.every((slot) => slot === null || typeof slot === "string")) return null;
  return { set, slots };
}

function isActive(player, character) {
  return player.connected !== false && Characters.isActive(player, character.id);
}

function queue(characterId, run) {
  const pass = (queues.get(characterId) ?? Promise.resolve()).then(run, run);
  const clear = () => {
    if (queues.get(characterId) === pass) queues.delete(characterId);
  };
  queues.set(characterId, pass);
  pass.then(clear, clear);
  return pass;
}

async function readSets(player) {
  return (await Spells.loadout(player)) ?? emptySets();
}

async function putBack(player, stored) {
  if (!stored) return;
  const sets = await readSets(player);
  await Spells.setLoadout(player, withSet(sets, stored.set, stored.slots), CONTEXT);
}

async function restore(player, character) {
  const raw = await Meta.get(character.id, META_KEY);
  if (raw === undefined || raw === null) return;
  try {
    await putBack(player, readStored(raw));
  } finally {
    await Groups.remove(character.id, GROUP);
  }
  await Meta.delete(character.id, META_KEY);
}

async function equip(player, character) {
  await restore(player, character);
  const own = await Spells.bonusLoadouts(player);
  const set = own === 0 ? 0 : DUEL_SET;
  const sets = await readSets(player);
  await Meta.set(character.id, META_KEY, { set, slots: sets[set] });
  await Spells.setLoadout(player, withSet(sets, set, duelSlots), CONTEXT);
  await Groups.set(character.id, GROUP, 0, RESOURCE);
  return set;
}

function setUp(names) {
  const spells = names.map(String).slice(0, SLOTS);
  duelSlots = Array.from({ length: SLOTS }, (_, slot) => (spells[slot] ? `native:${spells[slot]}` : null));
  Spells.registerRule({ id: RULE, module: RESOURCE, priority: PRIORITY, spells, bonusLoadouts: 1, group: GROUP });
  return spells;
}

function give(player, character) {
  return queue(character.id, () => equip(player, character));
}

function take(player, character) {
  return queue(character.id, () => (isActive(player, character) ? restore(player, character) : Groups.remove(character.id, GROUP)));
}

function repair(player, character) {
  return queue(character.id, async () => {
    if (isActive(player, character)) await restore(player, character);
  });
}

module.exports = { setUp, give, take, repair };
