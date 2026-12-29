// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const Characters = Core.service("characters");
const Notify = Core.service("notify");

const RESOURCE = "rw-school";

const Locale = Core.locale(RESOURCE);

const windows = new Set();

function logError(err) {
  console.error(`[${RESOURCE}] ${err?.stack ?? err}`);
}

function run(task) {
  Promise.resolve().then(task).catch(logError);
}

function safe(task) {
  return (...values) => run(() => task(...values));
}

function isOnline(player) {
  return Boolean(player) && player.connected !== false;
}

function plays(player, characterId) {
  return isOnline(player) && Characters.isActive(player, characterId);
}

function send(player, name, data) {
  if (isOnline(player)) player.emit(name, JSON.stringify(data));
}

function tell(player, text, kind) {
  if (!isOnline(player)) return;
  try {
    if (windows.has(player.id)) send(player, "rw-school:notice", { text });
    else Notify.info(player, { title: Locale.text("title"), text, kind });
  } catch (err) {
    logError(err);
  }
}

function tellCharacter(characterId, text, kind) {
  tell(Characters.playerOf(characterId), text, kind);
}

function announce(name, data) {
  run(() => Events.emit(name, data));
}

module.exports = { RESOURCE, windows, logError, run, safe, isOnline, plays, send, tell, tellCharacter, announce };
