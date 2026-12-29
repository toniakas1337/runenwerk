// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { HOUR_MS } = require("./config.js");

const Db = Core.service("db");

const times = new Map();

async function load() {
  for (const row of await Db.query("SELECT deed, heard_at FROM rw_housetasks_heard")) times.set(String(row.deed), Number(row.heard_at));
}

async function note(deed, at) {
  if (at - lastOf(deed) < HOUR_MS) return;
  await Db.query("INSERT INTO rw_housetasks_heard (deed, heard_at) VALUES (?, ?) ON DUPLICATE KEY UPDATE heard_at = VALUES(heard_at)", [deed, at]);
  times.set(deed, at);
}

function lastOf(deed) {
  return times.get(deed) ?? 0;
}

module.exports = { load, note, lastOf };
