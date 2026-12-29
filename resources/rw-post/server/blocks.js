// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const Db = Core.service("db");
const { TABLE_OPTIONS } = require("./letters.js");

async function setUp() {
  await Db.query(
    `CREATE TABLE IF NOT EXISTS rw_post_blocks (
       character_id BIGINT UNSIGNED NOT NULL,
       account_id BIGINT UNSIGNED NOT NULL,
       blocked_id BIGINT UNSIGNED NOT NULL,
       PRIMARY KEY (character_id, account_id)
     ) ${TABLE_OPTIONS}`,
  );
}

async function of(characterId) {
  const rows = await Db.query("SELECT account_id, blocked_id FROM rw_post_blocks WHERE character_id = ?", [characterId]);
  return rows.map((row) => ({ account: Number(row.account_id), character: Number(row.blocked_id) }));
}

async function has(characterId, account) {
  return (await Db.query("SELECT 1 FROM rw_post_blocks WHERE character_id = ? AND account_id = ?", [characterId, account])).length > 0;
}

function add(characterId, letter) {
  return Db.query("INSERT IGNORE INTO rw_post_blocks (character_id, account_id, blocked_id) VALUES (?, ?, ?)", [characterId, letter.senderAccount, letter.sender]);
}

async function lift(characterId, blockedId) {
  if (!Number.isSafeInteger(blockedId)) return;
  await Db.query("DELETE FROM rw_post_blocks WHERE character_id = ? AND blocked_id = ?", [characterId, blockedId]);
}

module.exports = { setUp, of, has, add, lift };
