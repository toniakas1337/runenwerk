// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const Db = Core.service("db");
const { TABLE_OPTIONS } = require("./letters.js");

const LIST_LIMIT = 20;

function shape(row) {
  return {
    id: Number(row.id),
    kind: row.kind,
    body: String(row.body),
    sender: Number(row.sender_id),
    senderAccount: Number(row.sender_account),
    recipient: Number(row.recipient_id),
    sentAt: Number(row.sent_at),
    reportedAt: Number(row.reported_at),
    earlier: Number(row.earlier ?? 0),
  };
}

async function setUp() {
  await Db.query(
    `CREATE TABLE IF NOT EXISTS rw_post_reports (
       id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
       letter_id BIGINT UNSIGNED NOT NULL UNIQUE,
       kind VARCHAR(8) NOT NULL,
       body TEXT NOT NULL,
       sender_id BIGINT UNSIGNED NOT NULL,
       sender_account BIGINT UNSIGNED NOT NULL,
       recipient_id BIGINT UNSIGNED NOT NULL,
       sent_at BIGINT NOT NULL,
       reported_at BIGINT NOT NULL,
       status VARCHAR(16) NOT NULL DEFAULT 'open',
       handled_by BIGINT UNSIGNED NULL,
       handled_at BIGINT NULL,
       KEY by_status (status, reported_at),
       KEY by_sender (sender_account, status)
     ) ${TABLE_OPTIONS}`,
  );
  await Db.query(
    `CREATE TABLE IF NOT EXISTS rw_post_suspensions (
       account_id BIGINT UNSIGNED NOT NULL PRIMARY KEY,
       character_id BIGINT UNSIGNED NOT NULL,
       until_at BIGINT NOT NULL,
       set_by BIGINT UNSIGNED NOT NULL
     ) ${TABLE_OPTIONS}`,
  );
}

async function add(letter) {
  const result = await Db.query(
    `INSERT IGNORE INTO rw_post_reports (letter_id, kind, body, sender_id, sender_account, recipient_id, sent_at, reported_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [letter.id, letter.kind, letter.body, letter.sender, letter.senderAccount, letter.recipient, letter.sentAt, Date.now()],
  );
  return result.affectedRows === 1 ? Number(result.insertId) : 0;
}

async function lettersOf(characterId) {
  const rows = await Db.query("SELECT letter_id FROM rw_post_reports WHERE recipient_id = ?", [characterId]);
  return new Set(rows.map((row) => Number(row.letter_id)));
}

async function countSince(characterId, since) {
  const [row] = await Db.query("SELECT COUNT(*) AS total FROM rw_post_reports WHERE recipient_id = ? AND reported_at > ?", [characterId, since]);
  return Number(row.total);
}

async function open(exceptAccount) {
  const rows = await Db.query(
    `SELECT r.*, (SELECT COUNT(*) FROM rw_post_reports e WHERE e.sender_account = r.sender_account AND e.status = 'suspended') AS earlier
     FROM rw_post_reports r WHERE r.status = 'open' AND r.sender_account <> ? ORDER BY r.reported_at LIMIT ${LIST_LIMIT}`,
    [exceptAccount],
  );
  return rows.map(shape);
}

async function find(id, exceptAccount) {
  const rows = await Db.query("SELECT * FROM rw_post_reports WHERE id = ? AND status = 'open' AND sender_account <> ?", [id, exceptAccount]);
  return rows.length ? shape(rows[0]) : null;
}

async function close(id, status, staffAccount) {
  const result = await Db.query("UPDATE rw_post_reports SET status = ?, handled_by = ?, handled_at = ? WHERE id = ? AND status = 'open'", [status, staffAccount, Date.now(), id]);
  return result.affectedRows === 1;
}

function suspend({ account, character, until, staffAccount }) {
  return Db.query(
    `INSERT INTO rw_post_suspensions (account_id, character_id, until_at, set_by) VALUES (?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE character_id = VALUES(character_id), set_by = VALUES(set_by), until_at = GREATEST(until_at, VALUES(until_at))`,
    [account, character, until, staffAccount],
  );
}

async function suspendedUntil(account) {
  const [row] = await Db.query("SELECT until_at FROM rw_post_suspensions WHERE account_id = ? AND until_at > ?", [account, Date.now()]);
  return row ? Number(row.until_at) : 0;
}

async function suspensions() {
  const rows = await Db.query("SELECT account_id, character_id, until_at FROM rw_post_suspensions WHERE until_at > ? ORDER BY until_at", [Date.now()]);
  return rows.map((row) => ({ account: Number(row.account_id), character: Number(row.character_id), until: Number(row.until_at) }));
}

async function lift(account) {
  return (await Db.query("DELETE FROM rw_post_suspensions WHERE account_id = ?", [account])).affectedRows > 0;
}

module.exports = { setUp, add, lettersOf, countSince, open, find, close, suspend, suspendedUntil, suspensions, lift };
