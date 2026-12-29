// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const Db = Core.service("db");

const TABLE_OPTIONS = "ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci";
const DELIVERY_BATCH = 50;

function shape(row) {
  return {
    id: Number(row.id),
    kind: row.kind,
    sender: Number(row.sender_id),
    senderAccount: Number(row.sender_account),
    recipient: Number(row.recipient_id),
    body: String(row.body),
    sentAt: Number(row.sent_at),
    arrivesAt: Number(row.arrives_at),
    deliveredAt: Number(row.delivered_at),
    isRead: Number(row.read_at) > 0,
    isKept: Number(row.kept) === 1,
    perch: row.perch ? JSON.parse(row.perch) : null,
  };
}

async function rows(sql, values) {
  return (await Db.query(sql, values)).map(shape);
}

async function count(sql, values) {
  return Number((await Db.query(`SELECT COUNT(*) AS total FROM rw_post_letters WHERE ${sql}`, values))[0].total);
}

async function change(sql, values) {
  return (await Db.query(sql, values)).affectedRows;
}

async function setUp() {
  await Db.query(
    `CREATE TABLE IF NOT EXISTS rw_post_letters (
       id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
       kind VARCHAR(8) NOT NULL,
       sender_id BIGINT UNSIGNED NOT NULL,
       sender_account BIGINT UNSIGNED NOT NULL,
       recipient_id BIGINT UNSIGNED NOT NULL,
       body TEXT NOT NULL,
       perch TEXT NULL,
       sent_at BIGINT NOT NULL,
       arrives_at BIGINT NOT NULL,
       delivered_at BIGINT NOT NULL DEFAULT 0,
       noticed TINYINT NOT NULL DEFAULT 0,
       read_at BIGINT NOT NULL DEFAULT 0,
       kept TINYINT NOT NULL DEFAULT 0,
       removed TINYINT NOT NULL DEFAULT 0,
       KEY by_recipient (recipient_id, removed),
       KEY by_sender (sender_account, sent_at),
       KEY by_arrival (delivered_at, arrives_at)
     ) ${TABLE_OPTIONS}`,
  );
}

async function add({ kind, sender, senderAccount, recipient, body, perch, sentAt, arrivesAt }) {
  const result = await Db.query(
    `INSERT INTO rw_post_letters (kind, sender_id, sender_account, recipient_id, body, perch, sent_at, arrives_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [kind, sender, senderAccount, recipient, body, perch ? JSON.stringify(perch) : null, sentAt, arrivesAt],
  );
  return Number(result.insertId);
}

function inbox(characterId) {
  return rows("SELECT * FROM rw_post_letters WHERE recipient_id = ? AND removed = 0 AND delivered_at > 0 ORDER BY delivered_at DESC, id DESC", [characterId]);
}

function flying(characterId) {
  return rows("SELECT * FROM rw_post_letters WHERE sender_id = ? AND removed = 0 AND delivered_at = 0 ORDER BY arrives_at", [characterId]);
}

async function received(characterId, id) {
  if (!Number.isSafeInteger(id)) return null;
  const found = await rows("SELECT * FROM rw_post_letters WHERE id = ? AND recipient_id = ? AND removed = 0 AND delivered_at > 0", [id, characterId]);
  return found[0] ?? null;
}

function due(now) {
  return rows(`SELECT * FROM rw_post_letters WHERE delivered_at = 0 AND arrives_at <= ? AND removed = 0 ORDER BY arrives_at LIMIT ${DELIVERY_BATCH}`, [now]);
}

async function deliver(id, now) {
  return (await change("UPDATE rw_post_letters SET delivered_at = ? WHERE id = ? AND delivered_at = 0 AND removed = 0", [now, id])) === 1;
}

function unnoticed(characterId) {
  return rows("SELECT * FROM rw_post_letters WHERE recipient_id = ? AND delivered_at > 0 AND noticed = 0 AND removed = 0 ORDER BY delivered_at", [characterId]);
}

async function markNoticed(ids) {
  if (ids.length) await change(`UPDATE rw_post_letters SET noticed = 1 WHERE id IN (${ids.map(() => "?").join(", ")})`, ids);
}

async function markRead(id) {
  return (await change("UPDATE rw_post_letters SET read_at = ? WHERE id = ? AND read_at = 0 AND removed = 0", [Date.now(), id])) === 1;
}

async function closedHowler(characterId) {
  const found = await rows(
    "SELECT * FROM rw_post_letters WHERE recipient_id = ? AND kind = 'howler' AND delivered_at > 0 AND read_at = 0 AND removed = 0 ORDER BY delivered_at LIMIT 1",
    [characterId],
  );
  return found[0] ?? null;
}

function setKept(id, isKept) {
  return change("UPDATE rw_post_letters SET kept = ? WHERE id = ?", [isKept ? 1 : 0, id]);
}

function remove(id) {
  return change("UPDATE rw_post_letters SET removed = 1 WHERE id = ?", [id]);
}

function seize(account) {
  return change("UPDATE rw_post_letters SET removed = 1 WHERE sender_account = ? AND delivered_at = 0", [account]);
}

async function usage(account, recipient, since) {
  const [sent, toRecipient, inMailbox] = await Promise.all([
    count("sender_account = ? AND sent_at > ?", [account, since]),
    count("sender_account = ? AND recipient_id = ? AND sent_at > ?", [account, recipient, since]),
    count("recipient_id = ? AND removed = 0", [recipient]),
  ]);
  return { sent, toRecipient, inMailbox };
}

async function lastHowler(account) {
  const [row] = await Db.query("SELECT MAX(sent_at) AS sent_at FROM rw_post_letters WHERE sender_account = ? AND kind = 'howler'", [account]);
  return Number(row?.sent_at) || 0;
}

async function tidy({ readBefore, unreadBefore, removedBefore }) {
  const old = await change(
    `UPDATE rw_post_letters SET removed = 1
     WHERE removed = 0 AND kept = 0 AND delivered_at > 0 AND ((read_at > 0 AND read_at < ?) OR (read_at = 0 AND delivered_at < ?))`,
    [readBefore, unreadBefore],
  );
  await change("DELETE FROM rw_post_letters WHERE removed = 1 AND sent_at < ?", [removedBefore]);
  return old;
}

module.exports = {
  TABLE_OPTIONS, setUp, add, inbox, flying, received, due, deliver, unnoticed, markNoticed, markRead,
  closedHowler, setKept, remove, seize, usage, lastHowler, tidy,
};
