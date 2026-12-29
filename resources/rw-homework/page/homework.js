// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const SECTIONS = [
  { id: "open", rune: 2 },
  { id: "done", rune: 4 },
  { id: "works", rune: 9 },
  { id: "set", rune: 6 },
].map((section) => ({ ...section, text: `sections.${section.id}` }));
const SHOW = { open: showOpen, done: showDone, works: showWorks, set: showSet };
const LEAVE = { quiz: leaveQuiz, essay: leaveEssay, sheet: leaveLeaf };

let isShown = false;

function dispatch(name, data) {
  if (inGame) toGame(name, data);
  else playPreview(name, data);
}

function sectionsHere() {
  const { own, desk } = view;
  const isStudent = !desk || own.open.length > 0 || own.done.length > 0;
  return [...(isStudent ? ["open", "done"] : []), ...(desk ? ["works", "set"] : [])];
}

function showSection(id) {
  SHOW[id]();
  goTo(id);
}

function chooseSection(id) {
  if (isBookBusy(book)) return;
  keepDraft();
  leaf = null;
  showSection(id);
}

function takeView(next) {
  view = next;
  receivedAt = Date.now();
}

function openBook({ locale, texts, view: next, focus }) {
  setTexts(locale, texts);
  restBook(book);
  forgetDrafts();
  takeView(next);
  isShown = true;
  quiz = null;
  leaf = null;
  plan = null;
  library = next.desk?.books ?? [];
  chosenTask = focus ?? 0;
  shownSection = "";
  shownSpread = "";
  byId("owner").textContent = next.me.name;
  byId("hall").hidden = false;
  playIntro(book, "short");
  loadFonts().then(() => {
    if (!isShown || view !== next) return;
    const sections = sectionsHere();
    showBookmarks(book, sections);
    showSection(sections[0]);
  });
}

function leaveSpread() {
  const leave = LEAVE[shownSpread];
  if (leave) leave();
  return Boolean(leave);
}

function refresh({ action, quiz: asked, result, sheet }) {
  if (asked) return beginQuiz(asked);
  if (sheet) return openLeaf(sheet);
  if (result) return takeResult(result);
  if (action === "hand") {
    chosenRecord = view.own.done[0]?.id ?? 0;
    sealBurst(book);
    return showSection("done");
  }
  if (action === "set") {
    plan = null;
    return showSection("works");
  }
  if (leaf && !SHEET_ENDS.includes(action)) return showLeafPages();
  if (leaf) return leaveLeaf();
  return SHOW[shownSection]();
}

function takeState({ text, view: next, ...answer }) {
  if (!isShown) return;
  setBookBusy(book, false);
  liftSlip(book);
  takeView(next);
  showBookmarks(book, sectionsHere());
  refresh(answer);
  if (text) showToast("success", text);
}

function takeRefusal({ text }) {
  if (!isShown) return;
  setBookBusy(book, false);
  refuseOnBook(book);
  showToast("error", text);
}

function closeBook() {
  isShown = false;
  forgetDrafts();
  restBook(book);
  clearSparks();
  document.querySelector(".toasts")?.replaceChildren();
  byId("hall").hidden = true;
}

function leaveBook() {
  if (!isShown) return;
  keepDraft();
  dispatch("close", {});
}

setUpBook(book, { sections: SECTIONS, label: "title", onChoose: chooseSection });
byId("close").addEventListener("click", leaveBook);
window.addEventListener("keydown", (event) => {
  if (event.key !== "Escape" || !isShown || liftSlip(book) || leaveSpread()) return;
  leaveBook();
});

fromGame("rw-homework:open", openBook);
fromGame("rw-homework:state", takeState);
fromGame("rw-homework:refusal", takeRefusal);
fromGame("rw-homework:close", closeBook);
toGame("ready", {});
