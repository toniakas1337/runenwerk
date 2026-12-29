// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { RESOURCE, reportsPerHour } = require("./config.js");
const { Locale, report: logError, refuse, inform } = require("./base.js");
const Articles = require("./articles.js");
const Issues = require("./issues.js");
const Log = require("./log.js");
const Team = require("./team.js");
const Words = require("./words.js");

const Characters = Core.service("characters");
const Db = Core.service("db");

const HOUR_MS = 3600000;
const LIST_MAX = 60;

async function tellStaff(article) {
  for (const { player, character, account } of Characters.sessions()) {
    if (!character || account.id === article.accountId) continue;
    try {
      if (await Team.can(player, "texts")) inform(player, Locale.text("reports.staff"), "warning");
    } catch (err) {
      logError(err);
    }
  }
}

async function countRecent(account) {
  const [row] = await Db.query("SELECT COUNT(*) AS total FROM rw_paper_report WHERE reporter_account = ? AND reported_at > ?", [account, Date.now() - HOUR_MS]);
  return Number(row.total);
}

async function demandPrinted(issueId, articleId) {
  const issue = await Issues.get(issueId);
  if (issue?.status !== "published") refuse("issues.gone");
  const piece = (await Issues.prints(issue.id)).find((entry) => entry.articleId === articleId);
  if (!piece || piece.isRetracted) refuse("reports.gone");
  return (await Articles.get(articleId)) ?? refuse("reports.gone");
}

async function add({ player, character }, { id, articleId, reason: given }) {
  const article = await demandPrinted(id, articleId);
  const account = Log.accountOf(player);
  if (article.accountId === account) refuse("reports.own");
  const reason = Words.reason(given);
  if ((await countRecent(account)) >= reportsPerHour) refuse("reports.tooMany");
  const row = await Db.query("INSERT IGNORE INTO rw_paper_report (article_id, issue_id, reporter_id, reporter_account, reason, reported_at) VALUES (?, ?, ?, ?, ?, ?)", [
    article.id, id, character.id, account, reason, Date.now(),
  ]);
  if (row.affectedRows !== 1) refuse("reports.already");
  console.info(`[${RESOURCE}] Article ${article.id} in issue ${id} reported by account ${account}`);
  tellStaff(article).catch(logError);
  return { text: Locale.text("reports.sent") };
}

async function by(account) {
  const rows = await Db.query("SELECT article_id FROM rw_paper_report WHERE reporter_account = ?", [account]);
  return new Set(rows.map((row) => Number(row.article_id)));
}

async function open(exceptAccount) {
  const rows = await Db.query(
    `SELECT a.id, a.character_id, a.headline, a.pen_name, COUNT(*) AS total, MIN(r.reported_at) AS first_at
     FROM rw_paper_report r JOIN rw_paper_article a ON a.id = r.article_id
     WHERE r.status = 'open' AND a.account_id <> ? GROUP BY a.id, a.character_id, a.headline, a.pen_name ORDER BY first_at LIMIT ${LIST_MAX}`,
    [exceptAccount],
  );
  return rows.map((row) => ({
    id: Number(row.id), characterId: Number(row.character_id), headline: String(row.headline), penName: String(row.pen_name), count: Number(row.total),
  }));
}

async function countOpen(exceptAccount) {
  const [row] = await Db.query(
    "SELECT COUNT(DISTINCT r.article_id) AS total FROM rw_paper_report r JOIN rw_paper_article a ON a.id = r.article_id WHERE r.status = 'open' AND a.account_id <> ?",
    [exceptAccount],
  );
  return Number(row.total);
}

async function about(articleId) {
  const rows = await Db.query(`SELECT reporter_id, reason, reported_at FROM rw_paper_report WHERE article_id = ? AND status = 'open' ORDER BY id LIMIT ${LIST_MAX}`, [articleId]);
  return rows.map((row) => ({ characterId: Number(row.reporter_id), reason: String(row.reason), at: Number(row.reported_at) }));
}

async function close(articleId, status) {
  return (await Db.query("UPDATE rw_paper_report SET status = ? WHERE article_id = ? AND status = 'open'", [status, articleId])).affectedRows > 0;
}

async function dismiss(who, { id, reason: given }) {
  await Team.demand(who.player, "texts");
  const article = (await Articles.get(id)) ?? refuse("reports.nothingOpen");
  if (article.accountId === Log.accountOf(who.player)) refuse("reports.ownArticle");
  const reason = Words.reason(given);
  if (!(await close(article.id, "dismissed"))) refuse("reports.nothingOpen");
  await Log.write(who, "keep-article", { articleId: article.id, issueId: article.issueId, reason });
  return { id: article.id, text: Locale.text("reports.dismissed") };
}

async function greetStaff(player) {
  if (!(await Team.can(player, "texts"))) return;
  const waiting = await countOpen(Log.accountOf(player));
  if (waiting) inform(player, Locale.plural("reports.waiting", waiting), "warning");
}

module.exports = { add, by, open, countOpen, about, close, dismiss, greetStaff };
