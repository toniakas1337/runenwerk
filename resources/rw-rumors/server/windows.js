// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { Locale, safe, send, inform } = require("./base.js");
const Views = require("./views.js");

const Characters = Core.service("characters");

const windows = new Map();

function whoIs(player) {
  const session = Characters.session(player);
  const character = Characters.active(player);
  return session && character ? { id: character.id, name: character.name, account: session.account.id } : null;
}

function of(player) {
  return windows.get(player.id) ?? null;
}

function isCurrent(player, view, who) {
  return windows.get(player.id) === view && Characters.isActive(player, who.id);
}

async function show(player, who, view) {
  windows.set(player.id, view);
  try {
    const state = await Views.read(player, who, view);
    if (isCurrent(player, view, who)) send(player, "open", { ...Views.codes(), view: state });
  } catch (err) {
    if (windows.get(player.id) === view) windows.delete(player.id);
    throw err;
  }
}

async function refresh(player, who, { text = "", error = "", chosen = 0 } = {}) {
  const view = of(player);
  if (!view) {
    inform(player, text || error, error ? "error" : "success");
    return;
  }
  const state = await Views.read(player, who, view);
  if (isCurrent(player, view, who)) send(player, "state", { view: state, text, error, chosen });
}

function update(player, patch) {
  const view = of(player);
  if (view) windows.set(player.id, { ...view, ...patch });
}

function close(player) {
  if (player && windows.delete(player.id)) send(player, "close");
}

function each(matches, run) {
  for (const { player } of Characters.sessions()) {
    const view = of(player);
    if (view && matches(view, player)) run(player, view);
  }
}

function touch(matches) {
  each(matches, safe((player) => {
    const who = whoIs(player);
    return who && refresh(player, who);
  }));
}

function shut(matches, key) {
  each(matches, (player) => {
    close(player);
    inform(player, Locale.text(key), "warning");
  });
}

module.exports = { whoIs, of, show, refresh, update, close, touch, shut, forget: (player) => windows.delete(player.id) };
