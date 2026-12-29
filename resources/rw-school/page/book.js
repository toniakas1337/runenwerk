// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const TICK_MS = 5000;
const DAY_MS = 86400000;
const MINUTE_MS = 60000;
const SECTIONS = [
  { id: "overview", rune: 9 },
  { id: "timetable", rune: 4 },
  { id: "studyDesk", rune: 2 },
  { id: "examDesk", rune: 10 },
  { id: "teaching", rune: 5 },
  { id: "staff", rune: 7 },
];
const DESKS = ["studyDesk", "examDesk"];
const GRADES = ["O", "E", "A", "M", "S", "T"];
const KINDS = ["spell", "recipe", "knowledge", "flight"];

const book = byId("book");
const onData = {};
const onEnter = {};
const onRefresh = {};
const onDone = {};
const spreads = {};
const deskOpen = { studyDesk: false, examDesk: false };
let overview = null;
let section = "";
let closeKey = "";
let isOpen = false;
let isFirstOpening = true;
let ticker = null;
let rolesAt = 0;

function dispatch(name, data) {
  if (inGame) toGame(name, data);
  else playPreview(name, data || {});
}

function request(id) {
  dispatch("get", { section: id });
}

function act(action, more) {
  if (isBookBusy(book)) return;
  setBookBusy(book, true);
  dispatch("do", { action, ...more });
}

function warn(text, field) {
  showToast("error", text);
  if (!field) return;
  field.closest(".input").classList.add("invalid");
  field.focus();
}

function dayStart(at) {
  const day = new Date(at);
  day.setHours(0, 0, 0, 0);
  return day.getTime();
}

function formatDate(at) {
  return new Date(at).toLocaleDateString(textCode, { weekday: "long", day: "numeric", month: "long" });
}

function formatShortDate(at) {
  return new Date(at).toLocaleDateString(textCode, { day: "numeric", month: "long" });
}

function nearDay(at) {
  const distance = Math.round((dayStart(at) - dayStart(Date.now())) / DAY_MS);
  return [t("common.today"), t("common.tomorrow")][distance] ?? "";
}

function formatDay(at) {
  const near = nearDay(at);
  return near ? t("common.nearDay", { near, date: formatDate(at) }) : formatDate(at);
}

function formatTime(at) {
  return new Date(at).toLocaleTimeString(textCode, { hour: "2-digit", minute: "2-digit" });
}

function formatSoon(at) {
  const isNear = dayStart(at) - dayStart(Date.now()) < 7 * DAY_MS;
  const day = nearDay(at) || (isNear ? new Date(at).toLocaleDateString(textCode, { weekday: "long" }) : formatShortDate(at));
  return t("common.soon", { day, time: formatTime(at) });
}

function yearLabel(lesson) {
  return t(lesson.kind === "exam" ? "common.examYear" : "common.year", { year: lesson.year });
}

function seatsLabel(lesson) {
  return t("common.seats", { taken: lesson.taken, seats: lesson.seats });
}

function gradeWord(grade) {
  return GRADES.includes(grade) ? t(`grades.${grade}`) : "";
}

function gradeLabel(grade) {
  return grade ? t("common.grade", { grade, word: gradeWord(grade) }) : t("common.noGrade");
}

function kindWord(kind) {
  return KINDS.includes(kind) ? t(`kinds.${kind}`) : "";
}

function runeOf(id) {
  return SECTIONS.find((entry) => entry.id === id).rune;
}

function isVisible(id) {
  if (DESKS.includes(id)) return deskOpen[id];
  if (id === "teaching") return overview?.roles.teacher === true;
  if (id === "staff") return overview?.roles.staff === true;
  return true;
}

function refreshSection() {
  if (isOpen && onRefresh[section]) onRefresh[section]();
}

function showSection() {
  const spread = spreads[section] ? spreads[section]() : section;
  const pane = book.querySelector(`.spread[data-spread="${spread}"]`);
  const isOther = pane.hidden;
  showSpread(book, section, spread);
  return isOther;
}

function turnTo(id, isFresh) {
  section = id;
  closePickers();
  showSection();
  if (onEnter[id]) onEnter[id]();
  if (!isFresh) request(id);
}

function arrangeBookmarks() {
  showBookmarks(book, SECTIONS.map((entry) => entry.id).filter(isVisible));
}

function buildGradeKey() {
  return GRADES.map((grade) => {
    const entry = build("span");
    const word = build("i");
    word.dataset.t = `grades.${grade}`;
    entry.append(build("b", "", grade), word);
    return entry;
  });
}

function openBook(data) {
  const isLong = isFirstOpening && !isReducedMotion;
  const view = DESKS.includes(data.view) ? data.view : "";
  setTexts(data.locale, data.texts);
  closeKey = String(data.key || "").toLowerCase();
  isOpen = true;
  isFirstOpening = false;
  setBookBusy(book, false);
  for (const desk of DESKS) deskOpen[desk] = desk === view;
  byId("hint").textContent = data.key ? t("hint.closeKey", { key: data.key }) : t("hint.close");
  takeOverview(data.overview, true);
  byId("hall").hidden = false;
  playIntro(book, isLong ? "long" : "short");
  const target = view || (section && isVisible(section) ? section : "overview");
  turnTo(target, target === "overview");
  sealBurst(book, { count: isLong ? 48 : 12, force: isLong ? 2.4 : 1.1 });
  clearInterval(ticker);
  ticker = setInterval(refreshSection, TICK_MS);
  if (!view) DESKS.forEach(request);
}

function rest() {
  isOpen = false;
  clearInterval(ticker);
  ticker = null;
  closePickers();
  restBook(book);
  byId("hall").hidden = true;
  clearSparks();
}

function leave() {
  rest();
  toGame("close");
}

function checkRoles() {
  if (!isOpen || section === "overview" || Date.now() - rolesAt < TICK_MS) return;
  rolesAt = Date.now();
  request("overview");
}

function takeReply(data) {
  setBookBusy(book, false);
  if (data.text) showToast(data.ok ? "success" : "error", String(data.text));
  if (!data.ok) refuseOnBook(book);
  if (!data.action) {
    checkRoles();
    return;
  }
  if (isOpen && section) request(section);
  if (!data.ok) return;
  sealBurst(book, { count: 36, force: 2.2 });
  if (onDone[data.action]) onDone[data.action]();
}

function takeNotice(data) {
  if (data.text) showToast("success", String(data.text));
}

function onKeyDown(event) {
  if (!isOpen) return;
  const isTyping = ["INPUT", "TEXTAREA"].includes(event.target.tagName) && event.key.length === 1;
  const wantsOut = event.key === "Escape" ? !closePickers() && !liftSlip(book) : !isTyping && event.key.toLowerCase() === closeKey;
  if (event.key === "Escape" || wantsOut) event.preventDefault();
  if (wantsOut) leave();
}

setUpBook(book, { sections: SECTIONS.map(({ id, rune }) => ({ id, rune, text: `sections.${id}` })), label: "common.sections", onChoose: (id) => turnTo(id) });
for (const key of document.querySelectorAll(".grade-key")) key.append(...buildGradeKey());
byId("close").addEventListener("click", leave);
window.addEventListener("keydown", onKeyDown);
document.addEventListener("input", (event) => event.target.closest(".input")?.classList.remove("invalid"));

fromGame("rw-school:open", openBook);
fromGame("rw-school:close", rest);
fromGame("rw-school:reply", takeReply);
fromGame("rw-school:notice", takeNotice);
fromGame("rw-school:data", (data) => {
  if (onData[data.section]) onData[data.section](data);
});
window.addEventListener("load", () => {
  loadFonts();
  toGame("ready");
});
