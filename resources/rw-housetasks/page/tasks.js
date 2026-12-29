// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const SECTIONS = [
  { id: "week", rune: 9, text: "ways.week" },
  { id: "past", rune: 4, text: "ways.past" },
  { id: "staff", rune: 1, text: "ways.staff" },
];

const book = byId("book");
let currentView = null;
let section = "week";
let isShown = false;

function dispatch(name, data) {
  if (inGame) toGame(name, data);
  else playPreview(name, data);
}

function act(action, more) {
  if (isBookBusy(book)) return;
  setBookBusy(book, true);
  dispatch("do", { action, ...more });
}

function leaveTasks() {
  if (isShown) dispatch("close", {});
}

function goTo(id) {
  section = id;
  showSpread(book, id);
}

function show(view) {
  currentView = view;
  byId("reader").textContent = view.me.house ? t("member", { name: view.me.name, house: houseName(view.me.house) }) : view.me.name;
  showBookmarks(book, view.staff ? ["week", "past", "staff"] : ["week", "past"]);
  showWeek(view);
  showPast(view);
  showStaff(view);
  goTo(section === "staff" && !view.staff ? "week" : section);
  celebrateWeek(view);
}

function openTasks({ locale, texts, view }) {
  setTexts(locale, texts);
  restBook(book);
  forgetFigures();
  buildRedrawForm();
  isShown = true;
  section = "week";
  byId("hall").hidden = false;
  playIntro(book, "short");
  loadFonts().then(() => {
    if (isShown) show(view);
  });
}

function updateTasks({ action, text, view }) {
  if (!isShown || !currentView) return;
  if (action !== "refresh") setBookBusy(book, false);
  if (action === "redraw") clearReason();
  show(view);
  if (!text) return;
  showToast("success", text);
  sealBurst(book, { count: 30, force: 1.6 });
}

function closeTasks() {
  isShown = false;
  currentView = null;
  restBook(book);
  clearSparks();
  document.querySelector(".toasts")?.replaceChildren();
  byId("hall").hidden = true;
}

setUpBook(book, { sections: SECTIONS, label: "title", onChoose: goTo });
byId("no-week").append(buildPageSigil(SECTIONS[0].rune));
byId("past-blank").append(buildPageSigil(SECTIONS[1].rune));
byId("close").addEventListener("click", leaveTasks);
window.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !liftSlip(book)) leaveTasks();
});

fromGame("rw-housetasks:open", openTasks);
fromGame("rw-housetasks:view", updateTasks);
fromGame("rw-housetasks:close", closeTasks);
fromGame("rw-housetasks:refusal", ({ text }) => {
  setBookBusy(book, false);
  refuseOnBook(book);
  showToast("error", text);
});
toGame("ready", {});
