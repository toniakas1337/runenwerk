// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { Locale, refuse, plays, send, inform } = require("./base.js");
const Company = require("./company.js");
const Views = require("./views.js");

const Characters = Core.service("characters");

const windows = new Map();

function of(player) {
  return windows.get(player.id) ?? null;
}

async function show(player, view) {
  const character = Characters.active(player) ?? refuse("noCharacter");
  const previous = windows.get(player.id);
  const next = { ...view };
  windows.set(player.id, next);
  try {
    const state = await Views.read(player, character, next);
    if (windows.get(player.id) !== next || !plays(player, character.id)) return;
    if (next.mode !== "shop") Company.endTrial(player);
    send(player, "open", { ...Views.codes(), view: state });
  } catch (err) {
    if (windows.get(player.id) === next) {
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

function update(player, patch) {
  const view = of(player);
  if (view) windows.set(player.id, { ...view, ...patch });
}

function forget(player) {
  windows.delete(player.id);
  Company.endTrial(player);
}

function close(player) {
  if (!windows.has(player.id)) return;
  forget(player);
  send(player, "close");
}

function closeShop(shopId) {
  for (const { player } of Characters.sessions()) {
    if (of(player)?.shopId !== shopId) continue;
    close(player);
    inform(player, Locale.text("shops.closed"), "warning");
  }
}

module.exports = { of, show, refresh, update, close, forget, closeShop };
