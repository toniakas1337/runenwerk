// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const SHEET = "sheet";
const TURN_KEYS = { ArrowRight: 1, PageDown: 1, ArrowLeft: -1, PageUp: -1 };
const SECTIONS = [
  { id: "textbook", rune: 9 },
  { id: "history", rune: 4 },
  { id: "reference", rune: 2 },
  { id: "story", rune: 5 },
  { id: "leaflet", rune: 7 },
  { id: "begun", rune: 10 },
  { id: "nights", rune: 1 },
  { id: SHEET, rune: 6 },
].map((section) => ({ ...section, text: `books.sections.${section.id}` }));

const book = byId("book");
let isShown = false;
let isEndWanted = false;

function dispatch(name, data) {
  if (inGame) toGame(name, data);
  else playPreview(name, data);
}

function showFoot() {
  const isReading = Boolean(sheet);
  byId("foot-title").textContent = isReading ? bookById(sheet.book).title : t("title");
  byId("contents").hidden = !isReading;
  byId("leaf-turner").hidden = !isReading;
  if (!isReading) byId("foot-note").textContent = "";
}

function showStock(kind) {
  leaveSheet();
  showList(kind);
  showBookmarks(book, sectionsHere());
  showSpread(book, shownKind || "textbook", "list");
  showFoot();
}

function showPage(page) {
  chooseBook(page.book);
  showBookmarks(book, [shownKind, SHEET]);
  showSpread(book, SHEET);
  showSheet({ ...page, isAtEnd: isEndWanted });
  isEndWanted = false;
  showFoot();
}

function openChapter(id, chapter, leaf, isFromBehind = false) {
  if (isBookBusy(book)) return;
  isEndWanted = isFromBehind;
  setBookBusy(book, true);
  dispatch("do", { action: "chapter", book: id, chapter, leaf });
}

function chooseSection(id) {
  if (id === SHEET || isBookBusy(book)) return;
  if (sheet) dispatch("do", { action: "list" });
  showStock(id);
}

function leaveBooks() {
  if (isShown) dispatch("close", {});
}

function openBooks({ locale, texts, list, page }) {
  setTexts(locale, texts);
  restBook(book);
  leaveSheet();
  isShown = true;
  isEndWanted = false;
  stock = list;
  chosenBook = "";
  shownClass = 0;
  byId("hall").hidden = false;
  playIntro(book, "short");
  loadFonts().then(() => {
    if (!isShown || stock !== list) return;
    if (page) showPage(page);
    else showStock("");
  });
}

function takeAnswer(answer) {
  if (!isShown) return;
  if (answer.action === "chapter" && answer.page) {
    setBookBusy(book, false);
    if (sheet) turnPage(book, answer.page.chapter >= sheet.chapter);
    showPage(answer.page);
  }
  if (answer.action === "read" && answer.read) takeRead(answer);
}

function takeRefusal({ text }) {
  setBookBusy(book, false);
  refuseOnBook(book);
  showToast("error", text);
}

function closeBooks() {
  isShown = false;
  leaveSheet();
  restBook(book);
  clearSparks();
  document.querySelector(".toasts")?.replaceChildren();
  byId("hall").hidden = true;
}

setUpBook(book, { sections: SECTIONS, label: "title", onChoose: chooseSection });
byId("contents").addEventListener("click", () => chooseSection(shownKind));
byId("close").addEventListener("click", leaveBooks);
window.addEventListener("keydown", (event) => {
  if (event.key === "Escape") leaveBooks();
  if (!sheet || !TURN_KEYS[event.key]) return;
  event.preventDefault();
  turnSheet(TURN_KEYS[event.key]);
});

fromGame("rw-library:books:open", openBooks);
fromGame("rw-library:books:state", takeAnswer);
fromGame("rw-library:books:refusal", takeRefusal);
fromGame("rw-library:books:close", closeBooks);
toGame("ready", {});
