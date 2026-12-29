// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const Characters = Core.service("characters");
const Permissions = Core.service("permissions", ["can"]);
const Config = require("./config.js");
const Letters = require("./letters.js");
const Reports = require("./reports.js");
const { Locale, report, inform, namesOf } = require("./util.js");
const { formatDate } = require("./dates.js");

const { RESOURCE } = Config;
const PERMISSION = "letters";

async function isAllowed(player) {
  return Core.has("permissions") && (await Permissions.can(player, PERMISSION));
}

async function read(account) {
  const [reports, suspensions] = await Promise.all([Reports.open(account), Reports.suspensions()]);
  const nameOf = await namesOf([...reports.flatMap((entry) => [entry.sender, entry.recipient]), ...suspensions.map((entry) => entry.character)]);
  return {
    days: Config.suspensionDays,
    reports: reports.map((entry) => ({
      id: entry.id,
      kind: entry.kind,
      from: nameOf(entry.sender),
      to: nameOf(entry.recipient),
      text: entry.body,
      sentAt: entry.sentAt,
      reportedAt: entry.reportedAt,
      earlier: entry.earlier,
    })),
    suspensions: suspensions.map((entry) => ({ account: entry.account, name: nameOf(entry.character), until: entry.until })),
  };
}

function tellAccount(account, text, kind) {
  const session = Characters.sessions().find((entry) => entry.account.id === account);
  if (session) inform(session.player, text, kind);
}

async function dismiss(account, data) {
  if (!(await Reports.find(Number(data?.id), account)) || !(await Reports.close(Number(data.id), "dismissed", account))) return { error: Locale.text("review.gone") };
  console.info(`[${RESOURCE}] Report ${Number(data.id)} dismissed by account ${account}`);
  return { message: Locale.text("review.dismissed") };
}

async function suspend(account, data) {
  const days = Number(data?.days);
  if (!Config.suspensionDays.includes(days)) return { error: Locale.text("errors.failed") };
  const entry = await Reports.find(Number(data?.id), account);
  if (!entry || !(await Reports.close(entry.id, "suspended", account))) return { error: Locale.text("review.gone") };
  await Reports.suspend({ account: entry.senderAccount, character: entry.sender, until: Date.now() + days * Config.DAY_MS, staffAccount: account });
  await Letters.seize(entry.senderAccount);
  const until = await Reports.suspendedUntil(entry.senderAccount);
  tellAccount(entry.senderAccount, Locale.text("notice.suspended", { date: formatDate(until) }), "warning");
  console.info(`[${RESOURCE}] Report ${entry.id}: account ${entry.senderAccount} may not send post for ${days} days, set by account ${account}`);
  return { message: Locale.plural("review.suspended", days) };
}

async function lift(account, data) {
  const suspended = Number(data?.account);
  if (suspended === account || !(await Reports.lift(suspended))) return { error: Locale.text("review.gone") };
  tellAccount(suspended, Locale.text("notice.lifted"), "success");
  console.info(`[${RESOURCE}] Account ${suspended} may send post again, lifted by account ${account}`);
  return { message: Locale.text("review.lifted") };
}

async function alertStaff() {
  if (!Core.has("permissions")) return;
  for (const session of Characters.sessions()) {
    try {
      if (session.character && (await isAllowed(session.player))) inform(session.player, Locale.text("notice.reported"));
    } catch (err) {
      report(err);
    }
  }
}

module.exports = { isAllowed, read, dismiss, suspend, lift, alertStaff };
