// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const EVENTS = "rw-societies";
const SECTIONS = [
  { id: "society", rune: 0, text: "sections.society" },
  { id: "members", rune: 4, text: "sections.members" },
  { id: "room", rune: 10, text: "sections.room" },
  { id: "found", rune: 5, text: "sections.found" },
  { id: "knock", rune: 8, text: "sections.knock" },
  { id: "staff", rune: 9, text: "staff.title" },
];
const RENDER = { society: showSociety, members: showMembers, room: showRoom, found: showFounding, knock: () => {} };
const FORMS = { post: "notice-form", knock: "knock-form" };

let section = "";

function sectionsOf({ society, found }) {
  return [...(society ? ["society", "members", "room"] : []), ...(found.canFound || found.pending ? ["found"] : []), "knock"];
}

function openSection(id) {
  section = id;
  render(current);
}

function render(view) {
  const societyBefore = current?.society?.id;
  current = view;
  if (view.mode === "staff") {
    showBookmarks(book, []);
    showSpread(book, "staff");
    showStaff(view);
    return;
  }
  const sections = sectionsOf(view);
  if (!sections.includes(section) || (view.society && view.society.id !== societyBefore)) [section] = sections;
  if (view.society) for (const id of ["society", "members", "room"]) RENDER[id](view);
  RENDER.found(view);
  showBookmarks(book, sections);
  showSpread(book, section);
}

function resetForms() {
  for (const form of document.querySelectorAll("form")) {
    form.reset();
    forgive(form);
  }
  resetFounding();
  chosenMember = 0;
}

function openBook({ locale, texts, signs: drawings, limits: bounds, view }) {
  const wasOpen = !byId("societies").hidden;
  setTexts(locale, texts);
  signs = drawings;
  limits = bounds;
  setBookBusy(book, false);
  if (!wasOpen || current?.mode !== view.mode) {
    restBook(book);
    resetForms();
    section = "";
    current = null;
  }
  book.classList.toggle("bare", view.mode === "staff");
  byId("societies").hidden = false;
  render(view);
  playIntro(book, wasOpen ? "short" : "long");
  sealBurst(book, { count: wasOpen ? 16 : 34, force: 2 });
}

function takeState({ view, text, error }) {
  if (byId("societies").hidden || !view) return;
  if (text) {
    liftSlip(book);
    if (FORMS[sent]) byId(FORMS[sent]).reset();
  }
  if (current?.found?.pending && !view.found?.pending) resetFounding();
  render(view);
  if (text) {
    showToast("success", text);
    sealBurst(book, { count: 36, force: 2.2 });
  }
  if (!error) return;
  refuseOnBook(book);
  showToast("error", error);
}

function settle({ text }) {
  setBookBusy(book, false);
  sent = "";
  if (text && current) showToast("error", text);
}

function hideBook() {
  restBook(book);
  clearSparks();
  current = null;
  byId("societies").hidden = true;
}

function leaveBook() {
  hideBook();
  toGame("close");
}

setUpBook(book, { sections: SECTIONS, label: "sections.label", onChoose: openSection });
byId("knock-sigil").append(buildPageSigil(8));
byId("leave").addEventListener("click", leaveBook);
window.addEventListener("keydown", (event) => {
  if (event.key !== "Escape") return;
  event.preventDefault();
  if (!liftSlip(book)) leaveBook();
});

fromGame(`${EVENTS}:open`, openBook);
fromGame(`${EVENTS}:state`, takeState);
fromGame(`${EVENTS}:settled`, settle);
fromGame(`${EVENTS}:close`, hideBook);

loadFonts();
toGame("ready");
