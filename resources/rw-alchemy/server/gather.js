// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { RESOURCE, gathering, ingredients } = require("./config.js");
const { Locale, report, safe, plays, send, inform, announce, playClip, stopClip } = require("./base.js");
const Day = require("./day.js");
const Goods = require("./goods.js");
const Places = require("./places.js");

const Characters = Core.service("characters");

const FEET_CM = 90;
const REFRESH_MS = 300000;

const patches = new Map();
const busy = new Map();
const full = new Set();
let isRunning = false;

function sproutAsLoot(patch) {
  const { place, ingredient } = patch;
  const items = [{ itemId: ingredient.item, count: ingredient.amount }];
  try {
    if (patch.lootId && Lootables.setItems(patch.lootId, items)) return true;
    patch.lootId = Lootables.place("foragable", place.x, place.y, place.z - FEET_CM, place.yaw, { items, mode: "shared", map: place.area });
  } catch (err) {
    console.warn(`[${RESOURCE}] ${place.name} cannot grow as a plant of the game: ${err.message}`);
    patch.lootId = 0;
  }
  if (patch.lootId) lockForFull(patch.lootId);
  return patch.lootId > 0;
}

function lockForFull(lootId) {
  for (const { player, character } of Characters.sessions()) {
    if (character && full.has(character.id)) setLock(player, lootId, true);
  }
}

function sprout(patch) {
  patch.timer = null;
  if (patch.ingredient.isForagable && sproutAsLoot(patch)) return;
  const name = patch.ingredient.name;
  patch.unregister = Places.registerSpot(patch.place, { name, text: Locale.text("spots.patch.text") }, (player) => gather(player, patch));
}

function wither(patch) {
  patch.unregister?.();
  patch.unregister = null;
  clearTimeout(patch.timer);
  patch.timer = setTimeout(safe(() => sprout(patch)), patch.ingredient.respawnMs);
}

function plant(place) {
  const ingredient = ingredients.get(place.kind);
  if (!ingredient) return;
  const patch = { place, ingredient, lootId: 0, unregister: null, timer: null, takenBy: 0 };
  patches.set(place.name, patch);
  sprout(patch);
}

function uproot(place) {
  const patch = patches.get(place.name);
  if (!patch) return;
  patches.delete(place.name);
  clearTimeout(patch.timer);
  patch.unregister?.();
  if (patch.lootId) Lootables.remove(patch.lootId);
}

function setLock(player, lootId, isLocked) {
  try {
    Lootables.setView(lootId, player, isLocked ? { locked: true } : null);
  } catch (err) {
    report(err);
  }
}

async function refresh(player, characterId) {
  const { gathered } = await Day.read(characterId);
  if (!plays(player, characterId)) return;
  const isFull = gathered >= gathering.perDay;
  if (isFull) full.add(characterId);
  else full.delete(characterId);
  for (const { lootId } of patches.values()) if (lootId) setLock(player, lootId, isFull);
}

function tellGathered(player, character, patch, amount) {
  const { ingredient, place } = patch;
  announce("gathered", { characterId: character.id, ingredient: ingredient.id, item: ingredient.item, amount, place: place.name });
  inform(player, Locale.plural("gather.done", amount, { name: ingredient.name }), "success");
}

async function finish(player, character, patch) {
  if (!plays(player, character.id) || !Places.isAt(player, patch.place.name) || patches.get(patch.place.name) !== patch) {
    inform(player, Locale.text("gather.left"), "warning");
    return;
  }
  const { ingredient } = patch;
  const { gathered } = await Day.read(character.id);
  const amount = Math.min(ingredient.amount, gathering.perDay - gathered);
  if (amount <= 0 || !(await Day.reserve(character.id, "gathered", amount, gathering.perDay))) {
    inform(player, Locale.text("gather.enough"), "warning");
    return;
  }
  if (!plays(player, character.id) || !(await Goods.give(player, ingredient.item, amount))) {
    await Day.release(character.id, "gathered", amount);
    inform(player, Locale.text("gather.failed"), "error");
    return;
  }
  if (patches.get(patch.place.name) === patch) wither(patch);
  tellGathered(player, character, patch, amount);
  if (gathered + amount >= gathering.perDay) await refresh(player, character.id);
}

function letGo(player, patch) {
  if (patch.takenBy === player.id) patch.takenBy = 0;
  busy.delete(player.id);
  stopClip(player, gathering.clip);
  send(player, "gathered");
}

async function gather(player, patch) {
  const character = Characters.active(player);
  if (!character || busy.has(player.id)) return;
  if (patch.takenBy) {
    inform(player, Locale.text("gather.taken"), "warning");
    return;
  }
  patch.takenBy = player.id;
  busy.set(player.id, { patch, timer: null });
  const { gathered } = await Day.read(character.id).catch((err) => {
    letGo(player, patch);
    throw err;
  });
  if (!busy.has(player.id)) return;
  if (gathered >= gathering.perDay) {
    letGo(player, patch);
    inform(player, Locale.text("gather.enough"), "warning");
    return;
  }
  send(player, "gather", { locale: Locale.code, texts: Locale.table("page."), name: patch.ingredient.name, duration: gathering.actionMs });
  playClip(player, gathering.clip);
  const end = safe(() => finish(player, character, patch).finally(() => letGo(player, patch)));
  busy.set(player.id, { patch, timer: setTimeout(end, gathering.actionMs) });
}

async function noteTaken(player, lootId, items) {
  const patch = [...patches.values()].find((entry) => entry.lootId === lootId);
  if (!patch) return;
  wither(patch);
  const character = Characters.active(player);
  const amount = items.reduce((sum, item) => sum + (Number(item.count) || 0), 0);
  if (!character || amount <= 0) return;
  await Day.add(character.id, "gathered", amount);
  tellGathered(player, character, patch, amount);
  await refresh(player, character.id);
}

function forget(player) {
  const action = busy.get(player.id);
  if (!action) return;
  clearTimeout(action.timer);
  letGo(player, action.patch);
}

function refreshFull() {
  for (const { player, character } of Characters.sessions()) {
    if (character && full.has(character.id)) refresh(player, character.id).catch(report);
  }
}

function setUp() {
  isRunning = true;
  for (const place of Places.all()) plant(place);
  setInterval(safe(refreshFull), REFRESH_MS);
}

function change(place, isNew) {
  if (!isRunning) return;
  if (isNew) plant(place);
  else uproot(place);
}

function cleanUp() {
  for (const { place } of [...patches.values()]) uproot(place);
}

module.exports = { setUp, change, refresh, noteTaken, forget, cleanUp };
