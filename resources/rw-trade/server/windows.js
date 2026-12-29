// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { Locale, refuse, plays, send, inform, report } = require("./base.js");
const Views = require("./views.js");

const Characters = Core.service("characters");

const windows = new Map();

function of(player) {
  return windows.get(player.id) ?? null;
}

async function show(player, view, text = "") {
  const character = Characters.active(player) ?? refuse("noCharacter");
  const previous = windows.get(player.id);
  const next = { ...view };
  windows.set(player.id, next);
  try {
    const state = await Views.read(player, character, next);
    if (windows.get(player.id) !== next || !plays(player, character.id)) return;
    send(player, "open", { ...Views.codes(), view: state, text });
  } catch (err) {
    if (windows.get(player.id) === next) {
      if (previous) windows.set(player.id, previous);
      else windows.delete(player.id);
    }
    throw err;
  }
}

async function refresh(player, text, error = "") {
  const view = of(player);
  const character = Characters.active(player);
  if (!view || !character) {
    inform(player, text || error, error ? "error" : "success");
    return;
  }
  const state = await Views.read(player, character, view);
  if (of(player) === view) send(player, "state", { view: state, text, error });
}

function close(player) {
  if (player && windows.delete(player.id)) send(player, "close");
}

function finish(player, text) {
  if (windows.delete(player.id)) send(player, "done", { text });
  else inform(player, text, "success");
}

function forget(player) {
  windows.delete(player.id);
}

function atCounter(counterId) {
  return Characters.sessions()
    .map(({ player }) => player)
    .filter((player) => of(player)?.counterId === counterId);
}

function refreshCounter(counterId, except) {
  for (const player of atCounter(counterId)) {
    if (player.id !== except.id) refresh(player, "").catch(report);
  }
}

function closeCounter(counterId) {
  for (const player of atCounter(counterId)) {
    close(player);
    inform(player, Locale.text("counters.closed"), "warning");
  }
}

module.exports = { of, show, refresh, refuse: (player, text) => refresh(player, "", text), close, finish, forget, refreshCounter, closeCounter };
