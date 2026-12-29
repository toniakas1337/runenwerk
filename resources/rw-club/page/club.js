// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const SECTIONS = [
  { id: "board", rune: 7, text: "ways.board" },
  { id: "evening", rune: 3, text: "ways.evening" },
];
const LIVELY = ["signup", "running"];

const book = byId("book");
const nameField = byId("evening-name");
let current = null;
let section = "board";
let isOpen = false;

function dispatch(name, data) {
  if (inGame) toGame(name, data);
  else playPreview(name, data);
}

function act(action, more) {
  if (isBookBusy(book)) return;
  setBookBusy(book, true);
  dispatch("do", { action, ...more });
}

function leaveClub() {
  if (isOpen) dispatch("close", {});
}

function goTo(id) {
  section = id;
  showSpread(book, id, id === "evening" ? eveningSpread(current) : id);
}

function show(view, isFresh) {
  current = view;
  nameField.maxLength = view.rules.titleMax;
  byId("reader").textContent = view.me.house ? t("member", { name: view.me.name, house: houseName(view.me.house) }) : view.me.name;
  showBoard(view, isFresh);
  showEvening(view);
  goTo(section);
}

function celebrate(before, view) {
  const hasWinner = view.evening?.status === "finished" && view.evening.winner !== null;
  if (!hasWinner || before.evening?.status !== "running" || section !== "evening") return;
  sparkBurst(...centerOf(byId("crown")), { count: 70, force: 2.6 });
}

function openClub({ locale, texts, view }) {
  setTexts(locale, texts);
  restBook(book);
  isOpen = true;
  nameField.value = "";
  byId("hall").hidden = false;
  playIntro(book, "short");
  loadFonts().then(() => {
    if (!isOpen) return;
    section = LIVELY.includes(view.evening?.status) ? "evening" : "board";
    show(view, true);
  });
}

function updateClub({ action, text, view }) {
  if (!isOpen || !current) return;
  const before = current;
  if (action !== "refresh") setBookBusy(book, false);
  if (action === "open") nameField.value = "";
  show(view, action === "season");
  if (action === "season") turnPage(book, view.seasons.indexOf(view.season.id) < view.seasons.indexOf(before.season.id));
  if (text) showToast("success", text);
  celebrate(before, view);
}

function closeClub() {
  isOpen = false;
  current = null;
  restBook(book);
  clearSparks();
  document.querySelector(".toasts")?.replaceChildren();
  byId("hall").hidden = true;
}

function turnSeason(step) {
  const id = current?.seasons[current.seasons.indexOf(current.season.id) + step];
  if (id !== undefined) act("season", { id });
}

setUpBook(book, { sections: SECTIONS, label: "title", onChoose: goTo });
walkByArrows(byId("places"), ".place");
for (const id of ["none-page", "signup-page"]) byId(id).append(buildPageSigil(SECTIONS[1].rune));
byId("older").addEventListener("click", () => turnSeason(1));
byId("newer").addEventListener("click", () => turnSeason(-1));
byId("close").addEventListener("click", leaveClub);
byId("opening").addEventListener("submit", (event) => {
  event.preventDefault();
  act("open", { title: nameField.value });
});
window.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !liftSlip(book)) leaveClub();
});

fromGame("rw-club:open", openClub);
fromGame("rw-club:view", updateClub);
fromGame("rw-club:close", closeClub);
fromGame("rw-club:refusal", ({ text }) => {
  setBookBusy(book, false);
  refuseOnBook(book);
  showToast("error", text);
});
toGame("ready", {});
