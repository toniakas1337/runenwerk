// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { RESOURCE } = require("./config.js");

const Characters = Core.service("characters");
const Db = Core.service("db");

const LINES_MAX = 40;

function accountOf(player) {
  return Characters.session(player)?.account.id ?? 0;
}

async function write({ player, character }, action, { articleId = null, issueId = null, targetId = null, reason = "" } = {}) {
  await Db.query(
    "INSERT INTO rw_paper_log (made_at, action, article_id, issue_id, target_id, character_id, account_id, reason) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
    [Date.now(), action, articleId, issueId, targetId, character.id, accountOf(player), reason],
  );
  const about = [articleId && `article ${articleId}`, issueId && `issue ${issueId}`, targetId && `character ${targetId}`].filter(Boolean).join(", ");
  console.info(`[${RESOURCE}] ${action}: ${about || "nothing else"}, by character ${character.id}, account ${accountOf(player)}${reason ? `, reason: ${reason}` : ""}`);
}

async function ofArticle(articleId) {
  const rows = await Db.query(`SELECT made_at, action, character_id, reason FROM rw_paper_log WHERE article_id = ? ORDER BY id DESC LIMIT ${LINES_MAX}`, [articleId]);
  return rows.map((row) => ({ at: Number(row.made_at), action: row.action, characterId: Number(row.character_id), reason: String(row.reason) }));
}

module.exports = { accountOf, write, ofArticle };
