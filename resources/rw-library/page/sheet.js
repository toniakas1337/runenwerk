// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const READ_GRACE_MS = 600;
const WHEEL_REST_MS = 320;
const COLUMN_SLACK = 0.1;

let sheet = null;
let leaves = 1;
let readTimer = 0;
let wheelAt = 0;

function countLeaves() {
  const flow = byId("flow");
  const width = flow.getBoundingClientRect().width;
  const gap = Number.parseFloat(getComputedStyle(flow).columnGap) || 0;
  leaves = Math.max(1, Math.ceil((flow.scrollWidth + gap) / (width + gap) - COLUMN_SLACK));
}

function nextChapter() {
  return bookById(sheet.book)?.chapters[sheet.chapter + 1] ?? null;
}

function showLeafNote() {
  byId("foot-note").textContent = t("books.leaf", { leaf: sheet.leaf + 1, count: leaves });
  byId("leaf-back").disabled = sheet.leaf === 0 && sheet.chapter === 0;
  byId("leaf-forward").disabled = sheet.leaf >= leaves - 1 && !nextChapter();
}

function nextText(next) {
  if (stock.source === "task") return t("books.toTask");
  return next ? t("books.next", { title: next.title }) : "";
}

function showEnd() {
  const text = nextText(nextChapter());
  byId("chapter-state").textContent = t(sheet.isRead ? "books.chapterRead" : "books.chapterEnd");
  byId("chapter-state").classList.toggle("known", sheet.isRead);
  byId("chapter-next").hidden = !text;
  byId("chapter-next").textContent = text;
}

function waitForRead() {
  window.clearTimeout(readTimer);
  if (!sheet || sheet.isRead || sheet.leaf < leaves - 1) return;
  readTimer = window.setTimeout(() => dispatch("do", { action: "read" }), Math.max(0, sheet.readyAt - Date.now()) + READ_GRACE_MS);
}

function showLeafAt(leaf) {
  sheet = { ...sheet, leaf: Math.max(0, Math.min(leaves - 1, leaf)) };
  setVars(byId("flow"), { leaf: sheet.leaf });
  noteMark(sheet.book, { chapter: sheet.chapter, leaf: sheet.leaf });
  showLeafNote();
  waitForRead();
}

function showSheet(page) {
  sheet = { ...page, readyAt: Date.now() + page.leastMs };
  const entry = bookById(page.book);
  byId("chapter-number").textContent = entry.chapters.length > 1 ? t("books.chapter", { number: page.chapter + 1 }) : entry.author;
  byId("chapter-title").textContent = page.title;
  byId("chapter-text").replaceChildren(...page.text.map((paragraph) => build("p", "", paragraph)));
  showEnd();
  countLeaves();
  showLeafAt(page.isAtEnd ? leaves - 1 : page.leaf);
}

function turnSheet(step) {
  if (!sheet || isBookBusy(book)) return;
  const leaf = sheet.leaf + step;
  if (leaf >= 0 && leaf < leaves) {
    turnPage(book, step > 0);
    showLeafAt(leaf);
    dispatch("do", { action: "leaf", leaf });
    return;
  }
  const chapter = sheet.chapter + step;
  if (bookById(sheet.book)?.chapters[chapter]) openChapter(sheet.book, chapter, 0, step < 0);
}

function takeRead(answer) {
  noteRead(answer);
  if (!sheet || sheet.book !== answer.book || !answer.read.includes(sheet.chapter)) return;
  sheet = { ...sheet, isRead: true };
  showEnd();
  sealBurst(book, { count: 26, force: 1.5 });
}

function leaveSheet() {
  window.clearTimeout(readTimer);
  sheet = null;
}

function turnByWheel(event) {
  if (!sheet || Date.now() - wheelAt < WHEEL_REST_MS || Math.abs(event.deltaY) < 4) return;
  wheelAt = Date.now();
  turnSheet(event.deltaY > 0 ? 1 : -1);
}

byId("leaf-back").addEventListener("click", () => turnSheet(-1));
byId("leaf-forward").addEventListener("click", () => turnSheet(1));
byId("chapter-next").addEventListener("click", () => {
  if (stock.source === "task") leaveBooks();
  else openChapter(sheet.book, sheet.chapter + 1, 0);
});
byId("sheet").addEventListener("wheel", turnByWheel, { passive: true });
byId("sheet").addEventListener("scroll", () => byId("sheet").scrollTo(0, 0));
window.addEventListener("resize", () => {
  if (!sheet) return;
  countLeaves();
  showLeafAt(sheet.leaf);
});
