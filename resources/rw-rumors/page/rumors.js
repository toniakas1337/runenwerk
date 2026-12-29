// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const EVENTS = "rw-rumors";
const STAGES = { desk: "hall", staff: "hall", board: "wall", found: "floor" };
const DEVICES = { desk: "book", staff: "book", board: "board", found: "found" };
const SECTIONS = [
  { id: "talk", rune: 3, text: "sections.talk" },
  { id: "notes", rune: 8, text: "sections.notes" },
  { id: "reports", rune: 5, text: "sections.reports" },
  { id: "texts", rune: 9, text: "sections.texts" },
  { id: "bans", rune: 2, text: "sections.bans" },
  { id: "boards", rune: 6, text: "sections.boards" },
];
const VIEWS = {
  desk: { setUp: () => [setUpTalk, setUpNotes].forEach((run) => run()), show: showDesk, settle: settleDesk },
  staff: { setUp: setUpStaff, show: () => turnTo(showStaff()), settle: settleStaff },
  board: { setUp: setUpBoard, show: showBoard, settle: settleBoard },
  found: { setUp: setUpFound, show: showFound, settle: () => {} },
};

let current = null;
let section = "";

function showDesk() {
  showTalk();
  showNotes();
  turnTo(["talk", "notes"]);
}

function settleDesk(chosen) {
  if (section === "talk") settleTalk(chosen);
  else settleNotes(chosen);
}

function turnTo(sections) {
  if (!sections.includes(section)) [section] = sections;
  showBookmarks(book, sections);
  showSpread(book, section);
}

function hasBook() {
  return STAGES[current.mode] === "hall";
}

function refuseHere() {
  if (hasBook()) refuseOnBook(book);
}

function firstSection({ mode, heard, notes }) {
  return mode === "desk" && (notes.some(({ isUnread }) => isUnread) || (!heard.length && notes.length)) ? "notes" : "";
}

function openWindow({ locale, texts, limits: sizes, view }) {
  const stage = byId(STAGES[view.mode]);
  setTexts(locale, texts);
  setBookBusy(book, false);
  restBook(book);
  limits = sizes;
  current = view;
  section = firstSection(view);
  for (const id of new Set(Object.values(STAGES))) byId(id).hidden = byId(id) !== stage;
  document.body.prepend(stage);
  VIEWS[view.mode].setUp();
  VIEWS[view.mode].show();
  playIntro(byId(DEVICES[view.mode]), "long");
  if (hasBook()) sealBurst(book, { count: 34, force: 2 });
}

function takeState({ view, text, error, chosen }) {
  if (!current || view.mode !== current.mode) return;
  current = view;
  if (text) {
    liftSlip(book);
    VIEWS[view.mode].settle(chosen);
  }
  VIEWS[view.mode].show();
  if (text) {
    showToast("success", text);
    if (hasBook()) sealBurst(book, { count: 36, force: 2.2 });
  }
  if (!error) return;
  refuseHere();
  showToast("error", error);
}

function settle({ text }) {
  setBookBusy(book, false);
  if (text && current) showToast("error", text);
}

function hideWindow() {
  restBook(book);
  clearSparks();
  current = null;
  for (const id of new Set(Object.values(STAGES))) byId(id).hidden = true;
}

function leave() {
  hideWindow();
  toGame("close");
}

function stepBack() {
  if (liftSlip(book)) return true;
  if (current?.mode === "board" && isAsking) {
    stopAsking();
    return true;
  }
  if (current?.mode !== "found" || !byId("found-deeds").querySelector("form")) return false;
  showFoundDeeds();
  return true;
}

setUpBook(book, {
  sections: SECTIONS,
  label: "sections.label",
  onChoose: (id) => {
    section = id;
    showSpread(book, id);
  },
});
for (const button of document.querySelectorAll(".leave")) button.addEventListener("click", leave);
window.addEventListener("keydown", (event) => {
  if (event.key !== "Escape") return;
  event.preventDefault();
  if (!stepBack()) leave();
});

fromGame(`${EVENTS}:open`, openWindow);
fromGame(`${EVENTS}:state`, takeState);
fromGame(`${EVENTS}:settled`, settle);
fromGame(`${EVENTS}:close`, hideWindow);

loadFonts();
toGame("ready");
