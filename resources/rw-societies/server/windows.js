// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { refuse, report, plays, send, inform } = require("./base.js");
const Views = require("./views.js");

const Characters = Core.service("characters");

const windows = new Map();

function of(player) {
  return windows.get(player.id) ?? null;
}

async function show(player, view) {
  const character = Characters.active(player) ?? refuse("noCharacter");
  const previous = windows.get(player.id);
  windows.set(player.id, view);
  try {
    const state = await Views.read(player, character, view);
    if (windows.get(player.id) !== view || !plays(player, character.id)) return;
    send(player, "open", { ...Views.codes(), view: state });
  } catch (err) {
    if (windows.get(player.id) === view) {
      if (previous) windows.set(player.id, previous);
      else windows.delete(player.id);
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
  if (of(player) === view) send(player, "state", { view: state, text, error });
}

function turn(player, change) {
  const view = of(player);
  if (view) windows.set(player.id, { ...view, ...change });
}

function close(player) {
  if (windows.delete(player.id)) send(player, "close");
}

function forget(player) {
  windows.delete(player.id);
}

function refreshMembers(society, exceptId) {
  for (const characterId of society.members.keys()) {
    const player = Characters.playerOf(characterId);
    if (player && player.id !== exceptId && of(player)?.mode === "society") refresh(player).catch(report);
  }
}

module.exports = { of, show, refresh, turn, close, forget, refreshMembers };
