// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const book = byId("book");

let view = null;
let shownSection = "";
let shownSpread = "";
let receivedAt = 0;

function formatWith(options, ms) {
  return new Intl.DateTimeFormat(textCode, { ...options, timeZone: view.rules.timeZone }).format(ms);
}

function dayOf(ms) {
  return formatWith({ weekday: "long", day: "numeric", month: "long" }, ms);
}

function dueDay(ms) {
  return dayOf(ms - 1);
}

function clockAt(ms) {
  return new Intl.DateTimeFormat(textCode, { hour: "2-digit", minute: "2-digit" }).format(ms);
}

function subjectName(id) {
  return view.names[id] ?? id;
}

function placeOf({ bookTitle, chapter }) {
  return t("place", { title: bookTitle, number: chapter + 1 });
}

function goTo(section, spread = section) {
  const isInside = shownSection === section && shownSpread !== spread;
  if (isInside) liftSlip(book);
  shownSection = section;
  shownSpread = spread;
  showSpread(book, section, spread);
  if (isInside) turnPage(book, spread !== section);
}

function order(action, data = {}) {
  if (isBookBusy(book)) return;
  setBookBusy(book, true);
  dispatch("do", { action, ...data });
}

function buildActions(...buttons) {
  const row = build("div", "page-actions");
  row.append(...buttons);
  return row;
}

function buildScroll(...children) {
  const area = build("div", "page-scroll fills");
  area.append(...children);
  return softenEdges(area);
}

function buildList(...lines) {
  const list = build("ul");
  list.append(...lines);
  return list;
}

function buildProse(text) {
  const prose = build("div", "prose");
  prose.append(...text.split(/\n+/).filter(Boolean).map((part) => build("p", "", part)));
  return prose;
}
