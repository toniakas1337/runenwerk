// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const Characters = Core.service("characters");
const Meta = Core.service("meta");
const Downed = Core.service("downed", ["is"]);
const Config = require("./defaults.js");
const { report, isConnected, inform, announce } = require("./util.js");

const { RESOURCE, FULL } = Config;
const KEY = `${RESOURCE}:state`;
const FED = "fed";
const NORMAL = "normal";
const LOW = "low";
const HOUR_MS = 3600000;
const REASON_MAX = 64;
const UNTOLD = { hungry: false, thirsty: false, state: NORMAL };

const Locale = Core.locale(RESOURCE);
const entries = new Map();

function clamp(value) {
  return Math.min(FULL, Math.max(Config.floor, value));
}

function readState(entry, now) {
  if (entry.hunger < Config.lowBelow || entry.thirst < Config.lowBelow) return LOW;
  if ((entry.hunger >= Config.fedFrom && entry.thirst >= Config.fedFrom) || entry.fedUntil > now) return FED;
  return NORMAL;
}

function describe(entry) {
  return {
    hunger: Math.round(entry.hunger),
    thirst: Math.round(entry.thirst),
    state: entry.state,
    hungry: entry.hunger < Config.lowBelow,
    thirsty: entry.thirst < Config.lowBelow,
    fedUntil: entry.fedUntil,
  };
}

function applyEffect(entry) {
  const player = entry.player;
  if (!isConnected(player) || typeof player.setDamageTakenMultiplier !== "function") return;
  const factor = Config.damageTaken[entry.state] ?? 1;
  player.setDamageTakenMultiplier(factor === 1 ? null : factor);
}

function tell(entry, before) {
  const now = describe(entry);
  if ((now.hungry && !before.hungry) || (now.thirsty && !before.thirsty)) {
    const key = now.hungry && now.thirsty ? "both" : now.hungry ? "hungry" : "thirsty";
    inform(entry.player, Locale.text(`notice.${key}.title`), Locale.text(`notice.${key}.text`));
    return;
  }
  if (now.state === FED && before.state !== FED) {
    inform(entry.player, Locale.text("notice.fed.title"), Locale.text("notice.fed.text"), "success");
  }
}

function store(player, change, reason, isQuiet) {
  const old = entries.get(player.id);
  const before = describe(old);
  const merged = { ...old, ...change, isDirty: true };
  const entry = { ...merged, state: readState(merged, Date.now()) };
  const view = describe(entry);
  entries.set(player.id, entry);

  if (view.state !== before.state) {
    applyEffect(entry);
    announce("rw:needs:state", { player, characterId: entry.characterId, state: view.state, previous: before.state });
  }
  if (!isQuiet) tell(entry, before);
  if (view.hunger !== before.hunger || view.thirst !== before.thirst || view.state !== before.state) {
    announce("rw:needs:changed", { player, characterId: entry.characterId, ...view, reason });
  }
  return view;
}

function get(player) {
  const entry = player ? entries.get(player.id) : null;
  return entry ? describe(entry) : null;
}

function nourish(player, portion, reason, isQuiet) {
  const entry = player ? entries.get(player.id) : null;
  if (!entry) return null;
  const hunger = Number(portion?.hunger) || 0;
  const thirst = Number(portion?.thirst) || 0;
  return store(player, { hunger: clamp(entry.hunger + hunger), thirst: clamp(entry.thirst + thirst) }, reason, isQuiet);
}

function feed(player, portion) {
  const reason = typeof portion?.reason === "string" && portion.reason ? portion.reason.slice(0, REASON_MAX) : "feed";
  return nourish(player, portion, reason, false);
}

function fill(player, { upTo, bonus, meal }, reason, isQuiet) {
  const entry = player ? entries.get(player.id) : null;
  if (!entry) return null;
  const change = {
    hunger: Math.max(entry.hunger, clamp(upTo)),
    thirst: Math.max(entry.thirst, clamp(upTo)),
    fedUntil: bonus > 0 ? Date.now() + bonus : entry.fedUntil,
    served: meal || entry.served,
  };
  return store(player, change, reason, isQuiet);
}

function servedAt(player) {
  return entries.get(player?.id)?.served ?? "";
}

function isDown(characterId) {
  if (!Core.has("downed")) return false;
  try {
    return Downed.is(characterId) === true;
  } catch (err) {
    report(err);
    return false;
  }
}

function drain(elapsed) {
  const hours = elapsed / HOUR_MS;
  for (const entry of [...entries.values()]) {
    if (!isConnected(entry.player) || isDown(entry.characterId)) continue;
    const change = {
      hunger: clamp(entry.hunger - Config.drainPerHour.hunger * hours),
      thirst: clamp(entry.thirst - Config.drainPerHour.thirst * hours),
    };
    store(entry.player, change, "drain", false);
    applyEffect(entries.get(entry.player.id));
  }
}

function readLevel(value) {
  return Number.isFinite(Number(value)) && value !== null ? clamp(Number(value)) : Config.start;
}

function readStored(stored) {
  const saved = stored && typeof stored === "object" ? stored : {};
  return {
    hunger: readLevel(saved.hunger),
    thirst: readLevel(saved.thirst),
    fedUntil: Number(saved.fedUntil) > 0 ? Number(saved.fedUntil) : 0,
    served: typeof saved.served === "string" ? saved.served : "",
  };
}

async function save(entry) {
  await Meta.set(entry.characterId, KEY, {
    hunger: Math.round(entry.hunger * 10) / 10,
    thirst: Math.round(entry.thirst * 10) / 10,
    fedUntil: entry.fedUntil,
    served: entry.served,
  });
}

function unload(player) {
  const entry = player ? entries.get(player.id) : null;
  if (!entry) return;
  entries.delete(player.id);
  if (isConnected(player)) player.setDamageTakenMultiplier?.(null);
  if (entry.isDirty) save(entry).catch(report);
}

async function load(player, character) {
  const known = entries.get(player.id);
  if (known?.characterId === character.id) {
    applyEffect(known);
    return;
  }
  if (known) unload(player);

  const stored = await Meta.get(character.id, KEY);
  if (!isConnected(player) || !Characters.isActive(player, character.id) || entries.has(player.id)) return;
  const fresh = { player, characterId: character.id, ...readStored(stored), isDirty: false };
  const entry = { ...fresh, state: readState(fresh, Date.now()) };
  entries.set(player.id, entry);
  applyEffect(entry);
  announce("rw:needs:changed", { player, characterId: character.id, ...describe(entry), reason: "load" });
  if (entry.state === LOW) tell(entry, UNTOLD);
}

function saveAll() {
  for (const entry of [...entries.values()]) {
    if (!entry.isDirty) continue;
    entries.set(entry.player.id, { ...entry, isDirty: false });
    save(entry).catch(report);
  }
}

function present() {
  return [...entries.values()].filter((entry) => isConnected(entry.player)).map((entry) => entry.player);
}

function cleanUp() {
  for (const player of present()) unload(player);
}

module.exports = { get, feed, nourish, fill, servedAt, drain, load, unload, saveAll, present, cleanUp, FED, LOW };
