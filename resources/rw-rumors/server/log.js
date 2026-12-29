// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { DAY_MS } = require("./config.js");

const Db = Core.service("db");

const TRAIL_MAX = 60;

function add(who, action, { textId = null, otherId = null, detail = "" } = {}) {
  return Db.query("INSERT INTO rw_rumors_log (text_id, action, character_id, account_id, other_id, detail, happened_at) VALUES (?, ?, ?, ?, ?, ?, ?)", [
    textId, action, who.id, who.account, otherId, detail, Date.now(),
  ]);
}

async function count(account, action, { since = Date.now() - DAY_MS, textId, otherId } = {}) {
  const filters = [
    ["text_id = ?", textId],
    ["other_id = ?", otherId],
  ].filter(([, value]) => value !== undefined);
  const where = ["account_id = ?", "action = ?", "happened_at > ?", ...filters.map(([sql]) => sql)].join(" AND ");
  const [row] = await Db.query(`SELECT COUNT(*) AS total FROM rw_rumors_log WHERE ${where}`, [account, action, since, ...filters.map(([, value]) => value)]);
  return Number(row.total);
}

async function trail(textId) {
  const rows = await Db.query(
    `SELECT action, character_id, account_id, other_id, detail, happened_at FROM rw_rumors_log WHERE text_id = ? ORDER BY id DESC LIMIT ${TRAIL_MAX}`,
    [textId],
  );
  return rows.map((row) => ({
    action: String(row.action),
    characterId: Number(row.character_id),
    otherId: row.other_id === null ? null : Number(row.other_id),
    detail: String(row.detail),
    at: Number(row.happened_at),
  }));
}

module.exports = { add, count, trail };
