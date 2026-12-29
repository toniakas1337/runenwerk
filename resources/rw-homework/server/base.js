// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const Characters = Core.service("characters");
const Notify = Core.service("notify");
const { RESOURCE, notices } = require("./config.js");

const Locale = Core.locale(RESOURCE);

class Refusal extends Error {}

function refuse(key, values) {
  throw new Refusal(Locale.text(key, values));
}

function logError(err) {
  console.error(`[${RESOURCE}] ${err?.stack ?? err}`);
}

function run(task) {
  return Promise.resolve().then(task).catch(logError);
}

function safe(task) {
  return (...values) => {
    run(() => task(...values));
  };
}

function plays(player, characterId) {
  return Boolean(player) && player.connected !== false && Characters.isActive(player, characterId);
}

function accountOf(player) {
  return String(Characters.session(player)?.account.id ?? "");
}

function send(player, name, data = {}) {
  if (player && player.connected !== false) player.emit(`${RESOURCE}:${name}`, JSON.stringify(data));
}

function inform(player, text, kind) {
  if (!text || !player || player.connected === false) return;
  try {
    Notify.info(player, { title: Locale.text("title"), text, kind });
  } catch (err) {
    logError(err);
  }
}

function tell(characterId, text, kind) {
  if (notices) inform(Characters.playerOf(characterId), text, kind);
}

function announce(what, data) {
  try {
    Events.emit(`rw:homework:${what}`, data);
  } catch (err) {
    logError(err);
  }
}

function formatDate(ms) {
  return new Intl.DateTimeFormat(Locale.code, { weekday: "long", day: "numeric", month: "long" }).format(ms - 1);
}

module.exports = { Locale, Refusal, refuse, logError, run, safe, plays, accountOf, send, inform, tell, announce, formatDate };
