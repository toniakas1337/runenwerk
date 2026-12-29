// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const Notify = Core.service("notify");
const { RESOURCE } = require("./config.js");

const Locale = Core.locale(RESOURCE);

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

function send(player, name, data) {
  if (isOnline(player)) player.emit(name, JSON.stringify(data));
}

function inform(player, text, kind) {
  if (!isOnline(player)) return;
  try {
    Notify.info(player, { title: Locale.text("title"), text, kind });
  } catch (err) {
    logError(err);
  }
}

function announce(name, data) {
  run(() => Events.emit(name, data));
}

module.exports = { Locale, logError, run, safe, isOnline, send, inform, announce };
