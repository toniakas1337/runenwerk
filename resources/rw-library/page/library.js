// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const EVENTS = "rw-library";
const MODES = { shelf: showShelf, book: showBook, sitting: showSitting, list: showReadBooks, staff: showStaff };

let current = null;

function device(mode) {
  return byId(mode === "shelf" ? "case" : "tome");
}

function render(view) {
  if (view.mode === "sitting" && current?.mode === "sitting") return;
  current = view;
  byId("case").hidden = view.mode !== "shelf";
  byId("tome").hidden = view.mode === "shelf";
  for (const part of document.querySelectorAll("[data-for]")) part.hidden = part.dataset.for !== view.mode;
  byId("back").hidden = view.mode !== "book" && view.mode !== "sitting";
  MODES[view.mode](view);
}

function openLibrary({ locale, texts, view, text }) {
  const wasOpen = !byId("library").hidden;
  const isSameMode = current?.mode === view.mode;
  setTexts(locale, texts);
  endOrder();
  if (!isSameMode) leaveTrial();
  if (view.mode !== "staff") leaveStaff();
  byId("library").hidden = false;
  render(view);
  if (!wasOpen || !isSameMode) {
    playIntro(device(view.mode), wasOpen ? "short" : "long");
    sparkBurst(...centerOf(device(view.mode)), { count: wasOpen ? 16 : 34, force: 2 });
  }
  if (text) showToast("success", text);
}

function takeState({ view, text, error }) {
  if (byId("library").hidden || !view) return;
  render(view);
  if (text) showToast("success", text);
  if (error) showToast("error", error);
}

function settle({ text }) {
  endOrder();
  if (text && current) showToast("error", text);
}

function hideLibrary() {
  endOrder();
  leaveTrial();
  leaveStaff();
  clearSparks();
  current = null;
  pickedBook = "";
  for (const id of ["case", "tome"]) byId(id).classList.remove("open");
  byId("library").hidden = true;
}

function leaveLibrary() {
  hideLibrary();
  toGame("close");
}

confirmTwice(byId("remove-shelf"), "staff.remove", () => order({ action: "remove", id: pickedShelf }));
byId("back").addEventListener("click", () => order({ action: "back" }));
byId("leave").addEventListener("click", leaveLibrary);
window.addEventListener("keydown", (event) => {
  if (event.key !== "Escape") return;
  event.preventDefault();
  leaveLibrary();
});

fromGame(`${EVENTS}:open`, openLibrary);
fromGame(`${EVENTS}:state`, takeState);
fromGame(`${EVENTS}:settled`, settle);
fromGame(`${EVENTS}:beat`, startBeat);
fromGame(`${EVENTS}:verdict`, takeVerdict);
fromGame(`${EVENTS}:ended`, showOutcome);
fromGame(`${EVENTS}:close`, hideLibrary);

loadFonts();
toGame("ready");
