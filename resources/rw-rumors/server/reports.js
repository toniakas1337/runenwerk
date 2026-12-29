// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { RESOURCE, HOUR_MS, reports: limits, permissions } = require("./config.js");
const { Locale, report: logError, refuse, inform, announce } = require("./base.js");
const Log = require("./log.js");
const Texts = require("./texts.js");
const Words = require("./words.js");

const Characters = Core.service("characters");
const Db = Core.service("db");
const Permissions = Core.service("permissions", ["can"]);

async function isStaff(player) {
  return Core.has("permissions") && (await Permissions.can(player, permissions.texts)) === true;
}

async function tellStaff() {
  for (const { player, character } of Characters.sessions()) {
    if (!character) continue;
    try {
      if (await isStaff(player)) inform(player, Locale.text("reports.staff"), "warning");
    } catch (err) {
      logError(err);
    }
  }
}

async function greetStaff(player, account) {
  if (!(await isStaff(player))) return;
  const [row] = await Db.query(
    "SELECT COUNT(DISTINCT r.text_id) AS total FROM rw_rumors_report r JOIN rw_rumors_text t ON t.id = r.text_id WHERE r.status = 'open' AND t.author_account <> ?",
    [account],
  );
  if (Number(row.total)) inform(player, Locale.plural("reports.staffOpen", Number(row.total)), "warning");
}

async function countOpen(textId) {
  const [row] = await Db.query("SELECT COUNT(*) AS total FROM rw_rumors_report WHERE text_id = ? AND status = 'open'", [textId]);
  return Number(row.total);
}

async function add(who, text, wanted) {
  const reason = Words.readReason(wanted);
  if (text.author.account === who.account) refuse("reports.own");
  if ((await Log.count(who.account, "report", { since: Date.now() - HOUR_MS })) >= limits.perHour) refuse("reports.tooMany");
  const row = await Db.query("INSERT IGNORE INTO rw_rumors_report (text_id, reporter_id, reporter_account, reason, reported_at) VALUES (?, ?, ?, ?, ?)", [
    text.id, who.id, who.account, reason, Date.now(),
  ]);
  if (row.affectedRows !== 1) refuse("reports.already");
  await Log.add(who, "report", { textId: text.id, detail: reason });
  const isHidden = limits.hideAt > 0 && (await countOpen(text.id)) >= limits.hideAt;
  if (isHidden) await Db.query("UPDATE rw_rumors_text SET is_hidden = 1 WHERE id = ?", [text.id]);
  tellStaff().catch(logError);
  announce("reported", { id: text.id, kind: text.kind });
  console.info(`[${RESOURCE}] Text ${text.id} (${text.kind}) reported by account ${who.account}${isHidden ? ", hidden until staff decides" : ""}`);
  return isHidden;
}

async function by(account) {
  const rows = await Db.query("SELECT text_id FROM rw_rumors_report WHERE reporter_account = ? AND status = 'open'", [account]);
  return new Set(rows.map((row) => Number(row.text_id)));
}

async function open(exceptAccount) {
  const rows = await Db.query(
    `SELECT t.*, COUNT(*) AS reports, MIN(r.reported_at) AS first_at FROM rw_rumors_report r JOIN rw_rumors_text t ON t.id = r.text_id
     WHERE r.status = 'open' AND t.author_account <> ? GROUP BY t.id ORDER BY first_at LIMIT 60`,
    [exceptAccount],
  );
  return rows.map((row) => ({ ...Texts.shape(row), reports: Number(row.reports), reportedAt: Number(row.first_at) }));
}

async function close(textId, status) {
  return (await Db.query("UPDATE rw_rumors_report SET status = ? WHERE text_id = ? AND status = 'open'", [status, textId])).affectedRows > 0;
}

module.exports = { add, by, open, close, greetStaff };
