// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const POTION = "WoundCleaning";
const POTION_STORE = "HealthPotionStorage";
const SETS = 4;
const SLOTS = 4;
const POLL_MS = 150;
const FULL_EVERY = 4;
const BEAT_EVERY = 16;
const ANSWER_MS = 2000;
const MEND_MS = 1000;
const MEND_TRIES = 30;
const DRIFT_MS = 400;
const TOTAL_DRIFT_S = 0.05;
const NOTHING = { spells: null, health: null, potions: null };
const NO_GROUPS = { spells: [], health: [] };
const NOT_DRAWN = { spells: false, health: false };
const REPLACED = Object.keys(NO_GROUPS);

let setup = null;
let choice = null;
let groups = NO_GROUPS;
let held = NO_GROUPS;
let drawn = NOT_DRAWN;
let current = NOTHING;
let sent = null;
let stock = null;
let number = 0;
let askedAt = 0;
let round = 0;
let poll = null;
let owed = [];
let mend = null;
let tries = 0;

function attempt(run) {
  try {
    return run() ?? null;
  } catch (_) {
    return null;
  }
}

function isCount(value) {
  return Number.isInteger(value) && value >= 0;
}

function readHealth() {
  const now = attempt(() => LocalPlayer.stateInfo.getHealth());
  const max = attempt(() => LocalPlayer.stateInfo.getMaxHealth());
  if (!Number.isFinite(now) || !Number.isFinite(max) || now < 0 || max <= 0) return null;
  return { now: Math.ceil(now), max: Math.ceil(max) };
}

function readPotions() {
  const count = attempt(() => Brewing.itemCount(POTION, POTION_STORE));
  return isCount(count) ? count : stock;
}

function readCooldown(spell, running) {
  const hit = running.find((entry) => entry.spell === spell);
  if (!hit || !(hit.remaining > 0) || !(hit.total > 0)) return null;
  return { ends: Date.now() + hit.remaining * 1000, remaining: hit.remaining, total: hit.total, paused: hit.paused === true };
}

function readSpells(set = attempt(() => Spells.currentLoadout())) {
  if (!Number.isInteger(set) || set < 0 || set >= SETS) return null;
  const loadout = attempt(() => Spells.loadout(set));
  const running = attempt(() => Spells.cooldowns());
  if (loadout?.index !== set || loadout.slots?.length !== SLOTS || !Array.isArray(running)) return null;
  return { set, slots: loadout.slots.map((spell) => (spell ? { spell: String(spell), cooldown: readCooldown(spell, running) } : null)) };
}

function wants(part) {
  return choice.on !== false && choice[part] !== false && groups[part].length > 0;
}

function readAll(isFull, set) {
  const isHealthWanted = wants("health");
  return {
    spells: wants("spells") ? (isFull || !current.spells ? readSpells(set) : current.spells) : null,
    health: isHealthWanted ? readHealth() : null,
    potions: isHealthWanted ? (isFull ? readPotions() : current.potions) : null,
  };
}

function isSameCooldown(a, b) {
  if (!a || !b) return a === b;
  if (a.paused !== b.paused || Math.abs(a.total - b.total) > TOTAL_DRIFT_S) return false;
  return Math.abs(a.paused ? (a.remaining - b.remaining) * 1000 : a.ends - b.ends) <= DRIFT_MS;
}

function isSameSpells(a, b) {
  if (!a || !b) return a === b;
  if (a.set !== b.set) return false;
  return a.slots.every((slot, i) => slot?.spell === b.slots[i]?.spell && isSameCooldown(slot?.cooldown ?? null, b.slots[i]?.cooldown ?? null));
}

function isSame(a, b) {
  return a.health?.now === b.health?.now && a.health?.max === b.health?.max && a.potions === b.potions && isSameSpells(a.spells, b.spells);
}

function packCooldown({ ends, remaining, total, paused }) {
  const left = paused ? remaining : (ends - Date.now()) / 1000;
  return left > 0 ? { remaining: left, total, paused } : null;
}

function packSpells({ set, slots }) {
  return { set, slots: slots.map((slot) => slot && { spell: slot.spell, cooldown: slot.cooldown && packCooldown(slot.cooldown) }) };
}

function isSilent() {
  return askedAt > 0 && Date.now() - askedAt > ANSWER_MS;
}

function giveBack() {
  tries += 1;
  owed = tries > MEND_TRIES ? [] : owed.filter((group) => attempt(() => Hud.showGroup(group)) !== true);
  if (owed.length) return;
  clearInterval(mend);
  mend = null;
}

function release(part) {
  owed = [...new Set([...owed, ...held[part]])];
  held = { ...held, [part]: [] };
  tries = 0;
  giveBack();
  if (owed.length && !mend) mend = setInterval(giveBack, MEND_MS);
}

function hold(part) {
  held = { ...held, [part]: groups[part] };
  owed = owed.filter((group) => !held[part].includes(group));
  for (const group of held[part]) attempt(() => Hud.hideGroup(group));
}

function settle() {
  for (const part of REPLACED) {
    const isReplaced = current[part] !== null && drawn[part] && !isSilent();
    if (isReplaced && !held[part].length) hold(part);
    if (!isReplaced && held[part].length) release(part);
  }
}

function report() {
  sent = current;
  number += 1;
  askedAt ||= Date.now();
  Events.emitLocal("rw-hud:combat", {
    number,
    spells: current.spells && packSpells(current.spells),
    health: current.health,
    potions: current.potions,
  });
}

function look(isFull, set) {
  if (!setup || !choice) return;
  current = readAll(isFull, set);
  drawn = { spells: drawn.spells && current.spells !== null, health: drawn.health && current.health !== null };
  settle();
  if (!sent || !isSame(current, sent) || (isFull && isSilent())) report();
}

function step() {
  round += 1;
  if (round % BEAT_EVERY === 0) sent = null;
  look(round % FULL_EVERY === 0);
}

function findGroups(names) {
  const known = attempt(() => Hud.groups().map(String)) ?? [];
  const wanted = names.map((name) => name.toLowerCase());
  return known.filter((group) => wanted.includes(group.toLowerCase()));
}

function stop() {
  clearInterval(poll);
  poll = null;
  for (const part of REPLACED) release(part);
  setup = null;
  current = NOTHING;
  drawn = NOT_DRAWN;
  sent = null;
  askedAt = 0;
}

function start(data) {
  stop();
  if (!data?.combat) return;
  setup = data.combat;
  stock = isCount(data.potions) ? data.potions : null;
  groups = { spells: findGroups(setup.native.spells), health: findGroups(setup.native.health) };
  for (const part of REPLACED) {
    if (setup.native[part].length && !groups[part].length) console.warn(`[rw-hud] The game has no HUD group named ${setup.native[part].join(", ")}, its own display for ${part} stays`);
  }
  look(true);
  poll = setInterval(step, POLL_MS);
}

function takeAnswer(answer) {
  if (!setup || !isCount(answer?.number)) return;
  askedAt = answer.number === number ? 0 : Date.now();
  drawn = {
    spells: answer.spells === true && current.spells !== null,
    health: answer.health === true && current.health !== null,
  };
  settle();
}

Events.on("rw-hud:state", start);
Events.on("rw-hud:off", stop);
Events.on("rw-hud:settings", (settings) => {
  choice = settings;
  sent = null;
  look(true);
});
Events.on("rw-hud:part", (part) => {
  if (part?.potions === undefined) return;
  stock = isCount(part.potions) ? part.potions : null;
  look(true);
});
Events.onLocal("rw-hud:drawn", takeAnswer);
Events.on("spellAssignment", () => look(true));
Events.on("spellCooldownChanged", () => look(true));
Events.on("spellLoadoutChanged", (set) => look(true, set));
Events.on("resourceStop", (name) => {
  if (!name || name === "rw-hud") stop();
});
