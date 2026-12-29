// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const Characters = Core.service("characters");
const Notify = Core.service("notify");
const { RESOURCE } = require("./config.js");

const Locale = Core.locale(RESOURCE);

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

function isConnected(player) {
  return Boolean(player) && player.connected !== false;
}

function send(player, name, data) {
  if (isConnected(player)) player.emit(name, JSON.stringify(data));
}

function inform(player, text, kind) {
  if (!isConnected(player)) return;
  try {
    Notify.info(player, { title: Locale.text("notice.title"), text, kind });
  } catch (err) {
    report(err);
  }
}

function announce(name, data) {
  try {
    Promise.resolve(Events.emit(name, data)).catch(report);
  } catch (err) {
    report(err);
  }
}

function accountOf(player) {
  return Characters.session(player)?.account.id ?? null;
}

async function namesOf(ids) {
  const rows = await Characters.names([...new Set(ids)]);
  const names = new Map(rows.map((row) => [row.id, row.name]));
  return (id) => names.get(id) ?? Locale.text("unknownName");
}

module.exports = { Locale, report, safe, isConnected, send, inform, announce, accountOf, namesOf };
