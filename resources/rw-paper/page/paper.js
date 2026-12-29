// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const EVENTS = "rw-paper";
const VIEWS = { issues: showIssues, mine: showMine, desk: showDesk, plan: showPlan, office: showOffice, texts: showTexts, stands: showStands };
const SECTIONS = [
  { id: "issues", rune: 4, text: "sections.issues" },
  { id: "mine", rune: 2, text: "sections.mine" },
  { id: "desk", rune: 6, text: "sections.desk" },
  { id: "plan", rune: 8, text: "sections.plan" },
  { id: "office", rune: 5, text: "sections.office" },
  { id: "texts", rune: 9, text: "sections.texts" },
  { id: "stands", rune: 0, text: "sections.stands" },
];
const FINISHED = ["submit", "correct"];
const SHEET_KEYS = { ArrowLeft: -1, ArrowRight: 1, PageUp: -1, PageDown: 1 };

function showUnseen({ unseen, waiting, reported }) {
  for (const [section, count] of [["mine", unseen], ["desk", waiting], ["texts", reported]]) book.querySelector(`.bookmark[data-section="${section}"]`).classList.toggle("has-news", count > 0 && section !== current.section);
}

function render(view) {
  current = view;
  put("paper-name", view.paper.name);
  showBookmarks(book, view.allowed);
  showUnseen(view);
  VIEWS[view.section](view.data);
  if (!writer) showSpread(book, view.section);
}

function showBook(view) {
  const wasHidden = byId("desk-stage").hidden;
  closeGazette();
  byId("desk-stage").hidden = false;
  render(view);
  if (!wasHidden) return;
  playIntro(book, "short");
  sealBurst(book, { count: 20, force: 1.8 });
}

function showIssueOver(view, issue) {
  current = view ?? null;
  byId("desk-stage").hidden = true;
  restBook(book);
  openGazette(issue);
}

function openPaper({ locale, texts, view, issue }) {
  hidePaper();
  setTexts(locale, texts);
  if (issue) showIssueOver(view, issue);
  else showBook(view);
}

function celebrate(action, text) {
  liftSlip(book);
  if (action === "appoint" || action === "hire") clearOffice();
  if (text) {
    showToast("success", text);
    sealBurst(book, { count: action === "publish" ? 90 : 34, force: 2.2 });
  }
}

function takeState({ view, issue, action, text, error }) {
  if (byId("desk-stage").hidden && byId("reading").hidden) return;
  setBookBusy(book, false);
  if (issue) {
    showIssueOver(view, issue);
    return;
  }
  if (!error && FINISHED.includes(action)) writer = null;
  if (!error && text) celebrate(action, text);
  showBook(view);
  if (!error && action === "create") openWriter(view.data.article, view.data.writer);
  if (!error) return;
  refuseOnBook(book);
  showToast("error", error);
}

function settle({ text }) {
  setBookBusy(book, false);
  if (text) showToast("error", text);
}

function hidePaper() {
  if (writer) closeWriter();
  closeGazette();
  restBook(book);
  clearTexts();
  clearOffice();
  clearSparks();
  current = null;
  byId("desk-stage").hidden = true;
}

function leavePaper() {
  hidePaper();
  toGame("close");
}

function chooseSection(section) {
  const turn = () => order({ action: "turn", section });
  if (writer) leaveWriter(turn);
  else if (section !== current.section) turn();
}

function goBack() {
  if (gazette) layDownGazette();
  else if (liftSlip(book)) return;
  else if (writer) returnFromWriter();
  else leavePaper();
}

setUpBook(book, { sections: SECTIONS, label: "sections.label", onChoose: chooseSection });
byId("leave").addEventListener("click", () => (writer ? leaveWriter(leavePaper) : leavePaper()));
window.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    event.preventDefault();
    goBack();
    return;
  }
  if (gazette && SHEET_KEYS[event.key]) showSheet(gazette.page + SHEET_KEYS[event.key]);
});

fromGame(`${EVENTS}:open`, openPaper);
fromGame(`${EVENTS}:state`, takeState);
fromGame(`${EVENTS}:saved`, takeSaved);
fromGame(`${EVENTS}:settled`, settle);
fromGame(`${EVENTS}:close`, hidePaper);

loadFonts();
toGame("ready");
