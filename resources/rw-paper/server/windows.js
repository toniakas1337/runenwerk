// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { Locale, plays, send, inform } = require("./base.js");

const Characters = Core.service("characters");

const windows = new Map();

function of(player) {
  return windows.get(player.id) ?? null;
}

function open(player, characterId, window) {
  windows.set(player.id, { section: "mine", id: null, search: "", reading: null, ...window, characterId });
}

function update(player, patch) {
  const window = of(player);
  if (window) windows.set(player.id, { ...window, ...patch });
}

function forget(player) {
  windows.delete(player.id);
}

function close(player) {
  if (!windows.has(player.id)) return;
  forget(player);
  send(player, "close");
}

function closeReaders(issueId) {
  for (const { player } of Characters.sessions()) {
    const window = of(player);
    if (window?.reading !== issueId || !plays(player, window.characterId)) continue;
    close(player);
    inform(player, Locale.text("issues.takenAway"), "warning");
  }
}

module.exports = { of, open, update, forget, close, closeReaders };
