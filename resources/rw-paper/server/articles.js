// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const Db = Core.service("db");

const OWN_MAX = 60;
const WAITING_MAX = 60;
const FOUND_MAX = 60;
const VERSIONS_MAX = 20;
const LIST = "id, character_id, account_id, status, section, headline, pen_name, is_unseen, issue_id, position, changed_at, submitted_at";
const OPEN = ["draft", "returned"];

function shape(row) {
  return {
    id: Number(row.id),
    characterId: Number(row.character_id),
    accountId: Number(row.account_id),
    status: row.status,
    section: row.section,
    headline: String(row.headline),
    penName: String(row.pen_name),
    body: String(row.body ?? ""),
    remark: String(row.remark ?? ""),
    isCorrected: Number(row.is_corrected) === 1,
    isUnseen: Number(row.is_unseen) === 1,
    revision: Number(row.revision ?? 0),
    issueId: Number(row.issue_id) || null,
    position: Number(row.position) || null,
    changedAt: Number(row.changed_at),
    submittedAt: Number(row.submitted_at),
  };
}

async function rows(sql, values) {
  return (await Db.query(sql, values)).map(shape);
}

async function change(sql, values) {
  return (await Db.query(sql, values)).affectedRows > 0;
}

async function get(id) {
  if (!Number.isSafeInteger(id)) return null;
  const [article] = await rows("SELECT * FROM rw_paper_article WHERE id = ?", [id]);
  return article ?? null;
}

async function own(characterId, id) {
  const article = await get(id);
  return article?.characterId === characterId && article.status !== "discarded" ? article : null;
}

function ofCharacter(characterId) {
  return rows(`SELECT ${LIST} FROM rw_paper_article WHERE character_id = ? AND status <> 'discarded' ORDER BY changed_at DESC, id DESC LIMIT ${OWN_MAX}`, [characterId]);
}

function waiting() {
  return rows(`SELECT ${LIST} FROM rw_paper_article WHERE status = 'submitted' ORDER BY submitted_at, id LIMIT ${WAITING_MAX}`);
}

function accepted() {
  return rows(`SELECT ${LIST} FROM rw_paper_article WHERE status = 'accepted' ORDER BY position IS NULL, position, submitted_at, id`);
}

function placed(issueId) {
  return rows("SELECT * FROM rw_paper_article WHERE issue_id = ? AND status = 'accepted' ORDER BY position, id", [issueId]);
}

function ofIssue(issueId) {
  return rows("SELECT * FROM rw_paper_article WHERE issue_id = ? ORDER BY position, id", [issueId]);
}

async function countOpen(accountId) {
  const [row] = await Db.query("SELECT COUNT(*) AS total FROM rw_paper_article WHERE account_id = ? AND status IN ('draft', 'returned', 'submitted')", [accountId]);
  return Number(row.total);
}

async function countWaiting() {
  const [row] = await Db.query("SELECT COUNT(*) AS total FROM rw_paper_article WHERE status = 'submitted'");
  return Number(row.total);
}

async function countUnseen(characterId) {
  const [row] = await Db.query("SELECT COUNT(*) AS total FROM rw_paper_article WHERE character_id = ? AND is_unseen = 1 AND status <> 'discarded'", [characterId]);
  return Number(row.total);
}

async function blank(characterId) {
  const [article] = await rows("SELECT * FROM rw_paper_article WHERE character_id = ? AND status = 'draft' AND headline = '' AND body = '' AND submitted_at = 0 LIMIT 1", [characterId]);
  return article ?? null;
}

async function create(characterId, accountId, section) {
  const now = Date.now();
  const result = await Db.query("INSERT INTO rw_paper_article (character_id, account_id, section, body, created_at, changed_at) VALUES (?, ?, ?, '', ?, ?)", [
    characterId, accountId, section, now, now,
  ]);
  return Number(result.insertId);
}

function save(id, { section, headline, body, penName }) {
  return Db.query("UPDATE rw_paper_article SET section = ?, headline = ?, body = ?, pen_name = ?, changed_at = ?, revision = revision + 1 WHERE id = ?", [
    section, headline, body, penName, Date.now(), id,
  ]);
}

function submit(id, { section, headline, body, penName }) {
  const now = Date.now();
  return Db.query(
    `UPDATE rw_paper_article SET status = 'submitted', section = ?, headline = ?, body = ?, pen_name = ?, is_corrected = 0, is_unseen = 0,
       issue_id = NULL, position = NULL, submitted_at = ?, changed_at = ?, revision = revision + 1 WHERE id = ?`,
    [section, headline, body, penName, now, now, id],
  );
}

function correct(id, { section, headline, body }) {
  return Db.query(
    `UPDATE rw_paper_article SET status = 'submitted', section = ?, headline = ?, body = ?, is_corrected = 1, issue_id = NULL, position = NULL,
       changed_at = ?, revision = revision + 1 WHERE id = ?`,
    [section, headline, body, Date.now(), id],
  );
}

function settle(id, status, { remark = "", isUnseen = true } = {}) {
  return Db.query(
    `UPDATE rw_paper_article SET status = ?, remark = ?, is_unseen = ?, issue_id = NULL, position = NULL, changed_at = ?, revision = revision + 1 WHERE id = ?`,
    [status, remark, isUnseen ? 1 : 0, Date.now(), id],
  );
}

function retract(id, reason) {
  return Db.query("UPDATE rw_paper_article SET status = 'retracted', remark = ?, is_unseen = 1, changed_at = ?, revision = revision + 1 WHERE id = ?", [reason, Date.now(), id]);
}

function place(id, issueId, position) {
  return Db.query("UPDATE rw_paper_article SET issue_id = ?, position = ? WHERE id = ? AND status = 'accepted'", [issueId, position, id]);
}

function markPrinted(issueId) {
  return Db.query("UPDATE rw_paper_article SET status = 'printed', remark = '', is_unseen = 1, changed_at = ? WHERE issue_id = ? AND status = 'accepted'", [Date.now(), issueId]);
}

function markSeen(characterId) {
  return change("UPDATE rw_paper_article SET is_unseen = 0 WHERE character_id = ? AND is_unseen = 1", [characterId]);
}

async function discard(article) {
  if (article.submittedAt) await settle(article.id, "discarded", { isUnseen: false });
  else await Db.query("DELETE FROM rw_paper_article WHERE id = ?", [article.id]);
}

function keepVersion(article, kind, characterId, accountId, { section, headline, body, penName }) {
  return Db.query(
    "INSERT INTO rw_paper_version (article_id, kind, character_id, account_id, section, headline, body, pen_name, made_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
    [article.id, kind, characterId, accountId, section, headline, body, penName, Date.now()],
  );
}

async function versions(id) {
  const found = await Db.query(`SELECT * FROM rw_paper_version WHERE article_id = ? ORDER BY id DESC LIMIT ${VERSIONS_MAX}`, [id]);
  return found.map((row) => ({
    kind: row.kind,
    characterId: Number(row.character_id),
    accountId: Number(row.account_id),
    section: row.section,
    headline: String(row.headline),
    body: String(row.body),
    penName: String(row.pen_name),
    at: Number(row.made_at),
  }));
}

async function isPenNameTaken(names, characterId) {
  const found = await Db.query("SELECT id FROM rw_paper_version WHERE kind = 'submitted' AND pen_name IN (?, ?) AND character_id <> ? LIMIT 1", [...names, characterId]);
  return found.length > 0;
}

async function countSubmissions(accountId, since) {
  const [row] = await Db.query("SELECT COUNT(*) AS total FROM rw_paper_version WHERE account_id = ? AND kind = 'submitted' AND made_at > ?", [accountId, since]);
  return Number(row.total);
}

async function search(text, characterIds) {
  const like = `%${text.replace(/[\\%_]/g, "\\$&")}%`;
  const byAuthor = characterIds.length ? `OR a.character_id IN (${characterIds.map(() => "?").join(", ")})` : "";
  const found = await Db.query(
    `SELECT a.id, a.character_id, a.account_id, a.status, v.section, v.headline, v.pen_name, a.is_unseen, a.issue_id, a.position, a.changed_at, a.submitted_at
     FROM rw_paper_article a JOIN rw_paper_version v ON v.id = (SELECT MAX(w.id) FROM rw_paper_version w WHERE w.article_id = a.id)
     WHERE v.headline LIKE ? OR v.pen_name LIKE ? OR v.body LIKE ? ${byAuthor}
     ORDER BY a.submitted_at DESC, a.id DESC LIMIT ${FOUND_MAX}`,
    [like, like, like, ...characterIds],
  );
  return found.map(shape);
}

async function sweep(before) {
  await Db.query(
    "DELETE v FROM rw_paper_version v JOIN rw_paper_article a ON a.id = v.article_id WHERE a.status = 'discarded' AND a.changed_at < ?",
    [before],
  );
  return Db.query("DELETE FROM rw_paper_article WHERE status = 'discarded' AND changed_at < ?", [before]);
}

module.exports = {
  OPEN, get, own, ofCharacter, waiting, accepted, placed, ofIssue, countOpen, countWaiting, countUnseen, blank, create, save, submit, correct,
  settle, retract, place, markPrinted, markSeen, discard, keepVersion, versions, isPenNameTaken, countSubmissions, search, sweep,
};
