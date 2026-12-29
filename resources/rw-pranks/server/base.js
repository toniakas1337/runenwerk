// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const Notify = Core.service("notify");
const { RESOURCE } = require("./config.js");

const Locale = Core.locale(RESOURCE);
const turns = new Map();

class Refusal extends Error {}

function refuse(key, values) {
  throw new Refusal(Locale.text(key, values));
}

function logError(err) {
  console.error(`[${RESOURCE}] ${err?.stack ?? err}`);
}

function run(task) {
  Promise.resolve().then(task).catch(logError);
}

function safe(task) {
  return (...values) => run(() => task(...values));
}

function attempt(task) {
  try {
    return task();
  } catch (err) {
    logError(err);
    return null;
  }
}

function inTurn(key, task) {
  const turn = (turns.get(key) ?? Promise.resolve()).then(task);
  const quiet = turn.catch(() => {});
  turns.set(key, quiet);
  quiet.then(() => turns.get(key) === quiet && turns.delete(key));
  return turn;
}

function isOnline(player) {
  return Boolean(player) && player.connected !== false;
}

function send(player, name, data) {
  if (isOnline(player)) player.emit(name, JSON.stringify(data));
}

function inform(player, text, kind) {
  if (isOnline(player)) attempt(() => Notify.info(player, { title: Locale.text("title"), text, kind }));
}

function announce(name, data) {
  run(() => Events.emit(name, data));
}

module.exports = { Locale, Refusal, refuse, logError, run, safe, attempt, inTurn, isOnline, send, inform, announce };
