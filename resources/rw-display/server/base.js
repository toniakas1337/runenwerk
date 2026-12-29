// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { RESOURCE, permission } = require("./config.js");

const Notify = Core.service("notify");
const Permissions = Core.service("permissions", ["can"]);

const Locale = Core.locale(RESOURCE);
const DATA_MAX = 4000;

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

function refuse(key, values) {
  throw new Refusal(Locale.text(key, values));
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

function inform(player, text, kind) {
  if (!text || !isConnected(player)) return;
  try {
    Notify.info(player, { title: Locale.text("title"), text, kind });
  } catch (err) {
    report(err);
  }
}

async function may(player) {
  return Core.has("permissions") && (await Permissions.can(player, permission)) === true;
}

function readData(raw) {
  if (typeof raw === "string" && raw.length > DATA_MAX) return null;
  try {
    const data = typeof raw === "string" ? JSON.parse(raw) : raw;
    return data && typeof data === "object" && !Array.isArray(data) ? data : null;
  } catch {
    return null;
  }
}

module.exports = { Locale, report, safe, refuse, explain, isConnected, send, inform, may, readData };
