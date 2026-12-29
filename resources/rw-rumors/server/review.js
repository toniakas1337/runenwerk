// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { RESOURCE, DAY_MS, permissions, suspensionDays } = require("./config.js");
const { Locale, refuse, announce } = require("./base.js");
const Boards = require("./boards.js");
const Log = require("./log.js");
const Messages = require("./messages.js");
const Reports = require("./reports.js");
const Suspensions = require("./suspensions.js");
const Texts = require("./texts.js");
const Words = require("./words.js");

const Characters = Core.service("characters");
const Db = Core.service("db");
const Permissions = Core.service("permissions", ["can"]);

const LIST_MAX = 80;
const SEARCH_MAX = 40;
const KINDS = ["note", "notice", "rumor"];
const BOARD_ACTIONS = ["pin", "unpin", "confiscate"];

async function may(player, what) {
  return Core.has("permissions") && (await Permissions.can(player, permissions[what])) === true;
}

async function rights(player) {
  const [canRead, canBuild] = await Promise.all([may(player, "texts"), may(player, "boards")]);
  return { canRead, canBuild };
}

async function demand(player, what) {
  if (!(await may(player, what))) refuse("staff.notAllowed");
}

async function demandText(who, id) {
  const text = (await Texts.get(id)) ?? refuse("staff.gone");
  if (text.author.account === who.account) refuse("staff.ownText");
  return text;
}

async function takeAway(who, text, reason) {
  await Db.query("UPDATE rw_rumors_text SET state = 'removed', is_hidden = 0, ends_at = LEAST(ends_at, ?) WHERE id = ?", [Date.now(), text.id]);
  await Reports.close(text.id, "removed");
  await Log.add(who, "remove", { textId: text.id, detail: reason });
  announce("removed", { id: text.id, kind: text.kind });
  console.info(`[${RESOURCE}] Text ${text.id} (${text.kind}) of account ${text.author.account} removed by account ${who.account}: ${reason}`);
}

async function suspend(who, text, days, reason) {
  const until = Date.now() + days * DAY_MS;
  await Suspensions.set({ account: text.author.account, characterId: text.author.id, reason, until, setBy: who.account });
  await Log.add(who, "suspend", { textId: text.id, otherId: text.author.id, detail: `${Locale.plural("staff.bannedFor", days)}: ${reason}` });
  console.info(`[${RESOURCE}] Account ${text.author.account} may not write for ${days} days, set by account ${who.account}: ${reason}`);
}

function tellAuthor({ author, kind }, days, reason) {
  const lines = [Locale.text(`removed.${kind}`, { reason }), days ? Locale.plural("removed.suspended", days) : ""];
  return Messages.tell(author.account, lines.filter(Boolean).join(" "), "warning");
}

async function remove(who, { id, reason: wanted, days = 0, takesAll }) {
  const reason = Words.readReason(wanted);
  if (days !== 0 && !suspensionDays.includes(days)) refuse("failed");
  const text = await demandText(who, id);
  const others = takesAll === true ? await Texts.select(`author_account = ? AND id <> ? AND state IN (${Texts.LIVE.map(() => "?").join(", ")})`, [text.author.account, id, ...Texts.LIVE]) : [];
  const targets = [...(Texts.isLive(text) ? [text] : []), ...others];
  if (!targets.length && !days) refuse("staff.alreadyGone");
  if (days) await suspend(who, text, days, reason);
  for (const target of targets) await takeAway(who, target, reason);
  await Reports.close(id, "removed");
  await tellAuthor(text, days, reason);
  return { text: Locale.plural(days ? "staff.removedAndSuspended" : "staff.removed", targets.length), ids: targets.map((target) => target.id) };
}

async function release(who, { id, reason: wanted }) {
  const reason = Words.readReason(wanted);
  const text = await demandText(who, id);
  const hadReports = await Reports.close(id, "dismissed");
  if (!hadReports && !text.isHidden) refuse("staff.gone");
  await Db.query("UPDATE rw_rumors_text SET is_hidden = 0 WHERE id = ?", [id]);
  await Log.add(who, "release", { textId: id, detail: reason });
  console.info(`[${RESOURCE}] Reports about text ${id} dismissed by account ${who.account}: ${reason}`);
  return { text: Locale.text("staff.released"), released: text.isHidden ? await Texts.get(id) : null };
}

async function lift(who, { account, reason: wanted }) {
  const reason = Words.readReason(wanted);
  if (!Number.isSafeInteger(account)) refuse("staff.gone");
  if (account === who.account) refuse("staff.ownText");
  const characterId = await Suspensions.lift(account);
  await Log.add(who, "lift", { otherId: characterId, detail: reason });
  await Messages.tell(account, Locale.text("staff.liftedNotice"), "success");
  console.info(`[${RESOURCE}] Account ${account} may write again, lifted by account ${who.account}: ${reason}`);
  return Locale.text("staff.lifted");
}

function readSearch({ text, kind }) {
  return { search: Words.readLine(text).slice(0, SEARCH_MAX), kind: KINDS.includes(kind) ? kind : "" };
}

function find({ search = "", kind = "" }) {
  const like = `%${search.replace(/[\\%_]/g, "\\$&")}%`;
  return Texts.select(`(? = '' OR kind = ?) AND (? = '' OR body LIKE ? OR title LIKE ? OR author_name LIKE ?) ORDER BY id DESC LIMIT ${LIST_MAX}`, [
    kind, kind, search, like, like, like,
  ]);
}

function shape(text) {
  const { id, kind, title, body, author, state, isHidden, createdAt } = text;
  const isOver = Texts.isLive(text) && text.endsAt <= Date.now();
  return { id, kind, title, body, author: author.name, state: isOver ? "gone" : state, isHidden, at: createdAt };
}

function otherName({ action, otherId }, names) {
  if (otherId === null) return "";
  return BOARD_ACTIONS.includes(action) ? (Boards.get(otherId)?.title ?? "") : (names.get(otherId) ?? "");
}

async function detail(who, id) {
  const text = id ? await Texts.get(id) : null;
  if (!text) return null;
  const isOwn = text.author.account === who.account;
  const trail = (await Log.trail(id)).filter(({ action }) => !(isOwn && action === "report"));
  const people = trail.flatMap((step) => [step.characterId, ...(step.otherId && !BOARD_ACTIONS.includes(step.action) ? [step.otherId] : [])]);
  const names = new Map((people.length ? await Characters.names([...new Set(people)]) : []).map(({ id: key, name }) => [key, name]));
  const { area, x, y, z } = text.place;
  return {
    ...shape(text),
    isOwn,
    account: text.author.account,
    isSigned: text.isSigned,
    board: text.boardId ? (Boards.get(text.boardId)?.title ?? "") : "",
    area,
    spot: [x, y, z].map(Math.round),
    trail: trail.map((step) => ({ action: step.action, at: step.at, who: names.get(step.characterId) ?? "", other: otherName(step, names), detail: step.detail })),
  };
}

async function read(player, who, view) {
  const { canRead, canBuild } = await rights(player);
  if (!canRead && !canBuild) refuse("staff.notAllowed");
  const [reports, texts, picked, suspensions] = canRead
    ? await Promise.all([Reports.open(who.account), find(view), detail(who, view.picked), Suspensions.list()])
    : [[], [], null, []];
  const names = new Map((suspensions.length ? await Characters.names([...new Set(suspensions.map(({ characterId }) => characterId))]) : []).map(({ id, name }) => [id, name]));
  return {
    mode: "staff",
    canRead,
    canBuild,
    days: suspensionDays,
    search: view.search ?? "",
    kind: view.kind ?? "",
    reports: reports.map((text) => ({ ...shape(text), reports: text.reports, reportedAt: text.reportedAt })),
    texts: texts.map(shape),
    picked,
    suspensions: suspensions.map(({ account, characterId, reason, until }) => ({ account, name: names.get(characterId) ?? "", reason, until, isOwn: account === who.account })),
    boards: canBuild ? Boards.all().map(({ id, title, hasModel, place }) => ({ id, title, hasModel, area: place.area })) : [],
  };
}

module.exports = { rights, demand, remove, release, lift, readSearch, read };
