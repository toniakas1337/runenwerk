// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { Locale, refuse } = require("./base.js");

const Db = Core.service("db");

async function of(account) {
  const [row] = await Db.query("SELECT reason, until_at FROM rw_rumors_suspension WHERE account_id = ? AND until_at > ?", [account, Date.now()]);
  return row ? { reason: String(row.reason), until: Number(row.until_at) } : null;
}

async function demandNone(account) {
  if (await of(account)) refuse("suspended");
}

function set({ account, characterId, reason, until, setBy }) {
  return Db.query(
    `INSERT INTO rw_rumors_suspension (account_id, character_id, reason, until_at, set_by) VALUES (?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE character_id = VALUES(character_id), reason = VALUES(reason), set_by = VALUES(set_by), until_at = GREATEST(until_at, VALUES(until_at))`,
    [account, characterId, reason, until, setBy],
  );
}

async function list() {
  const rows = await Db.query("SELECT account_id, character_id, reason, until_at FROM rw_rumors_suspension WHERE until_at > ? ORDER BY until_at", [Date.now()]);
  return rows.map((row) => ({ account: Number(row.account_id), characterId: Number(row.character_id), reason: String(row.reason), until: Number(row.until_at) }));
}

async function lift(account) {
  const [row] = await Db.query("SELECT character_id FROM rw_rumors_suspension WHERE account_id = ?", [account]);
  if (!row) refuse("staff.gone");
  await Db.query("DELETE FROM rw_rumors_suspension WHERE account_id = ?", [account]);
  return Number(row.character_id);
}

function dateOf(time) {
  return new Intl.DateTimeFormat(Locale.code, { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }).format(time);
}

module.exports = { of, demandNone, set, list, lift, dateOf };
