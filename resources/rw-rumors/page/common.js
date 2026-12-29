// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const HOURS_A_DAY = 24;
const LEAD_LENGTH = 90;

const book = byId("book");

let limits = {};

function order(data) {
  if (isBookBusy(book)) return;
  setBookBusy(book, true);
  if (inGame) toGame("do", data);
  else playPreview(data);
}

function put(id, text) {
  byId(id).textContent = text;
  byId(id).hidden = !text;
}

function keepOrFill(box, children) {
  const isSame = children.length === box.children.length && children.every((child, index) => child === box.children[index]);
  if (!isSame) refill(box, children);
}

function fillList(id, rows, empty) {
  refill(byId(id), rows.length ? rows : [build("p", "page-empty", empty)]);
}

function dayOf(time) {
  return new Date(time).setHours(0, 0, 0, 0);
}

function ago(time) {
  const days = Math.round((dayOf(time) - dayOf(Date.now())) / (HOURS_A_DAY * 3600000));
  return new Intl.RelativeTimeFormat(textCode, { numeric: "auto" }).format(days, "day");
}

function moment(time) {
  return new Intl.DateTimeFormat(textCode, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(time);
}

function howLong(hours) {
  const isShort = hours < HOURS_A_DAY * 2;
  return plural(isShort ? "hours" : "days", isShort ? hours : Math.round(hours / HOURS_A_DAY));
}

function shorten(text) {
  const line = text.replace(/\s+/g, " ");
  if (line.length <= LEAD_LENGTH) return line;
  const cut = line.slice(0, LEAD_LENGTH);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(" "), LEAD_LENGTH / 2))} …`;
}

function buildDeed(className, key, run) {
  const button = buildSlipButton(className, t(key), run);
  button.dataset.key = key;
  return button;
}

function buildDeeds(...deeds) {
  const row = build("div", "page-actions");
  row.append(...deeds.filter(Boolean));
  return row;
}

function reasonField(label) {
  return { name: "reason", label: t(label), isLong: true, sendsOnEnter: true, max: limits.reason };
}

function checkReason({ reason }) {
  return reason.length < 3 ? { name: "reason", text: t("report.short") } : null;
}

function askReport(id, side) {
  layForm(book, { side, title: t("report.title"), text: t("report.text"), submit: t("report.send"), cancel: t("back"), fields: [reasonField("report.reason")], check: checkReason }, ({ reason }) => order({ action: "report", id, reason }));
}

function buildReport(id, onCancel) {
  const form = buildForm({ submit: t("report.send"), cancel: t("back"), onCancel, fields: [reasonField("report.reason")], check: checkReason }, ({ reason }) => order({ action: "report", id, reason }));
  const box = build("div", "inline-form");
  box.append(build("p", "", t("report.text")), form.el);
  return { el: box, focus: form.focus };
}

function buildBan({ reason, until }) {
  const box = build("div", "ban");
  box.append(build("p", "", t("ban.text", { until })), build("p", "remark", t("ban.reason", { reason })));
  return box;
}
