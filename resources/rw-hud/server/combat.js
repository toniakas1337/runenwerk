// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const POTION = "WoundCleaning";
const SLOTS = [1, 2, 3, 4];
const SIZE_MIN = 0.05;
const OFFSET_MAX = 0.8;
const DEFAULTS = {
  native: { spells: ["PCActionRing", "ActionRing"], health: ["QuickHealthActions"] },
  order: SLOTS,
  lowHealth: 0.35,
  keys: { slots: ["1", "2", "3", "4"], sets: "F1–F4", potion: "G" },
  device: { right: 0.02, bottom: 0.014, size: 0.31 },
  spellsOnly: { right: 0.02, bottom: 0.12, size: 0.31 },
  healthOnly: { right: 0.34, bottom: 0.014, size: 0.2 },
  map: { ring: false, left: 0.027, bottom: 0.023, size: 0.246 },
  tool: { frame: false, left: 0.289, bottom: 0.061, size: 0.09 },
};

function isShare(value) {
  return Number.isFinite(value) && value >= 0 && value <= 1;
}

function isFit(name, value) {
  if (!isShare(value)) return false;
  return name === "size" ? value >= SIZE_MIN : value <= OFFSET_MAX;
}

function readNames(value) {
  return Array.isArray(value) ? value.filter((name) => typeof name === "string" && name) : [];
}

function readGroups(own, preset) {
  return Array.isArray(own) ? readNames(own) : preset;
}

function readKeys(own) {
  const slots = readNames(own?.slots);
  return {
    slots: slots.length === SLOTS.length ? slots : DEFAULTS.keys.slots,
    sets: String(own?.sets ?? ""),
    potion: String(own?.potion ?? ""),
  };
}

function readPlace(own, preset) {
  return Object.fromEntries(
    Object.entries(preset).map(([name, value]) => [name, typeof value === "boolean" ? own?.[name] === true : isFit(name, own?.[name]) ? own[name] : value]),
  );
}

function readOrder(own) {
  return Array.isArray(own) && own.length === SLOTS.length && SLOTS.every((slot) => own.includes(slot)) ? own : DEFAULTS.order;
}

function listMissing({ native, map }) {
  return [
    ...(native.spells.length ? [] : ["spells"]),
    ...(native.health.length ? [] : ["health"]),
    ...(native.spells.length || native.health.length ? [] : ["hints"]),
    ...(map.ring ? [] : ["map"]),
  ];
}

function readSettings(own) {
  const settings = {
    native: { spells: readGroups(own?.native?.spells, DEFAULTS.native.spells), health: readGroups(own?.native?.health, DEFAULTS.native.health) },
    order: readOrder(own?.order),
    lowHealth: isShare(own?.lowHealth) ? own.lowHealth : DEFAULTS.lowHealth,
    keys: readKeys(own?.keys),
    ...Object.fromEntries(["device", "spellsOnly", "healthOnly", "map", "tool"].map((name) => [name, readPlace(own?.[name], DEFAULTS[name])])),
  };
  return { ...settings, missing: listMissing(settings) };
}

function countPotions(player) {
  try {
    const count = player.inventory?.count(POTION);
    return Number.isInteger(count) && count >= 0 ? count : null;
  } catch (_) {
    return null;
  }
}

module.exports = { DEFAULTS, readSettings, countPotions };
