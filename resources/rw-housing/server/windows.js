// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { refuse, explain, plays, send, inform } = require("./base.js");
const Views = require("./views.js");

const Characters = Core.service("characters");

const windows = new Map();

function of(player) {
  return windows.get(player.id) ?? null;
}

function forget(player) {
  windows.delete(player.id);
}

function close(player) {
  if (windows.delete(player.id)) send(player, "close");
}

async function show(player, view) {
  const character = Characters.active(player) ?? refuse("noCharacter");
  const previous = of(player);
  windows.set(player.id, view);
  try {
    const state = await Views.read(player, character, view);
    if (of(player) === view && plays(player, character.id)) send(player, "open", { ...Views.codes(), view: state });
  } catch (err) {
    if (of(player) === view) {
      if (previous) windows.set(player.id, previous);
      else forget(player);
    }
    throw err;
  }
}

async function refresh(player, text = "", error = "") {
  const view = of(player);
  const character = Characters.active(player);
  if (!view || !character) {
    inform(player, text || error, error ? "error" : "success");
    return;
  }
  const state = await Views.read(player, character, view);
  if (of(player) === view && plays(player, character.id)) send(player, "state", { view: state, text, error });
}

function change(player, patch) {
  const view = of(player);
  if (view) windows.set(player.id, { ...view, ...patch });
}

function closeBroken(player, err) {
  close(player);
  inform(player, explain(err), "warning");
}

function refreshOthers(player, concerns) {
  for (const { player: other } of Characters.sessions()) {
    const view = of(other);
    if (view && other !== player && concerns(view, other)) refresh(other).catch((err) => closeBroken(other, err));
  }
}

module.exports = { of, show, refresh, change, close, closeBroken, forget, refreshOthers };
