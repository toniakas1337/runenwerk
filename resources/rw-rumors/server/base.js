// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const Notify = Core.service("notify");
const { RESOURCE } = require("./config.js");

const Locale = Core.locale(RESOURCE);

class Refusal extends Error {}

function report(err) {
  console.error(`[${RESOURCE}] ${err?.stack ?? err}`);
}

function safe(run) {
  return (...values) => {
    try {
      const pass = run(...values);
      if (typeof pass?.catch === "function") pass.catch(report);
    } catch (err) {
      report(err);
    }
  };
}

function attempt(run, fallback = null) {
  try {
    return run();
  } catch (err) {
    report(err);
    return fallback;
  }
}

function refuse(key, values) {
  throw new Refusal(Locale.text(key, values));
}

function refuseCount(key, count, values) {
  throw new Refusal(Locale.plural(key, count, values));
}

function explain(err) {
  if (err instanceof Refusal) return err.message;
  report(err);
  return Locale.text("failed");
}

function isConnected(player) {
  return Boolean(player) && player.connected !== false;
}

function send(player, name, data = {}) {
  if (isConnected(player)) player.emit(`${RESOURCE}:${name}`, JSON.stringify(data));
}

function inform(player, text, kind, title = Locale.text("title")) {
  if (text && isConnected(player)) attempt(() => Notify.info(player, { title, text, kind }));
}

function announce(name, data) {
  safe(() => Events.emit(`rw:rumors:${name}`, data))();
}

module.exports = { Locale, Refusal, report, safe, attempt, refuse, refuseCount, explain, isConnected, send, inform, announce };
