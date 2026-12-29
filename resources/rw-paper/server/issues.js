// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const Db = Core.service("db");

const LIST_MAX = 200;
const FIELDS = "id, status, number, name, motto, dateline, published_at, is_settled";

function shape(row) {
  return {
    id: Number(row.id),
    status: row.status,
    number: Number(row.number) || null,
    name: String(row.name),
    motto: String(row.motto),
    dateline: String(row.dateline),
    publishedAt: Number(row.published_at) || null,
  };
}

function shapePrint(row) {
  return {
    articleId: Number(row.article_id),
    position: Number(row.position),
    isRetracted: row.status !== "printed",
    section: row.section,
    sectionName: String(row.section_name),
    headline: String(row.headline),
    body: String(row.body ?? ""),
    byline: String(row.byline),
  };
}

async function first(sql, values) {
  const [row] = await Db.query(sql, values);
  return row ? shape(row) : null;
}

async function get(id) {
  return Number.isSafeInteger(id) ? first(`SELECT ${FIELDS} FROM rw_paper_issue WHERE id = ?`, [id]) : null;
}

function latest() {
  return first(`SELECT ${FIELDS} FROM rw_paper_issue WHERE status = 'published' ORDER BY number DESC LIMIT 1`);
}

function newest() {
  return first(`SELECT ${FIELDS} FROM rw_paper_issue WHERE number IS NOT NULL ORDER BY number DESC LIMIT 1`);
}

async function planned() {
  const existing = await first(`SELECT ${FIELDS} FROM rw_paper_issue WHERE status = 'planned' ORDER BY id LIMIT 1`);
  if (existing) return existing;
  await Db.query("INSERT INTO rw_paper_issue (changed_at) VALUES (?)", [Date.now()]);
  return first(`SELECT ${FIELDS} FROM rw_paper_issue WHERE status = 'planned' ORDER BY id LIMIT 1`);
}

async function list(withRetracted) {
  const wanted = withRetracted ? "status <> 'planned'" : "status = 'published'";
  return (await Db.query(`SELECT ${FIELDS} FROM rw_paper_issue WHERE ${wanted} ORDER BY number DESC LIMIT ${LIST_MAX}`)).map(shape);
}

async function unsettled() {
  return (await Db.query(`SELECT ${FIELDS} FROM rw_paper_issue WHERE status = 'published' AND is_settled = 0`)).map(shape);
}

async function prints(issueId) {
  return (await Db.query("SELECT * FROM rw_paper_print WHERE issue_id = ? ORDER BY position", [issueId])).map(shapePrint);
}

async function layOut(issueId, pieces) {
  await Db.query("DELETE FROM rw_paper_print WHERE issue_id = ?", [issueId]);
  for (const [index, piece] of pieces.entries()) {
    await Db.query(
      "INSERT INTO rw_paper_print (issue_id, position, article_id, section, section_name, headline, body, byline) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
      [issueId, index + 1, piece.articleId, piece.section, piece.sectionName, piece.headline, piece.body, piece.byline],
    );
  }
}

async function publish(id, { number, name, motto, dateline, publishedAt }) {
  const result = await Db.query(
    "UPDATE rw_paper_issue SET status = 'published', number = ?, name = ?, motto = ?, dateline = ?, published_at = ?, changed_at = ? WHERE id = ? AND status = 'planned'",
    [number, name, motto, dateline, publishedAt, publishedAt, id],
  );
  return result.affectedRows === 1;
}

function markSettled(id) {
  return Db.query("UPDATE rw_paper_issue SET is_settled = 1 WHERE id = ?", [id]);
}

function clearPrints(where, values) {
  return Db.query(`UPDATE rw_paper_print SET status = 'retracted', headline = '', body = '', byline = '' WHERE ${where}`, values);
}

async function retract(id) {
  await Db.query("UPDATE rw_paper_issue SET status = 'retracted', changed_at = ? WHERE id = ?", [Date.now(), id]);
  await clearPrints("issue_id = ?", [id]);
}

async function retractArticle(id, articleId) {
  await clearPrints("issue_id = ? AND article_id = ?", [id, articleId]);
  await Db.query("UPDATE rw_paper_issue SET changed_at = ? WHERE id = ?", [Date.now(), id]);
}

module.exports = { get, latest, newest, planned, list, unsettled, prints, layOut, publish, markSettled, retract, retractArticle };
