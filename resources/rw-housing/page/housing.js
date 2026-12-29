// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const EVENTS = "rw-housing";
const VIEWS = { home: showHome, offer: showOffer, chest: showChest, staff: showStaff };
const TURNS = { home: turnHome, staff: turnStaff };
const SECTIONS = [
  { id: "mine", rune: 0, text: "sections.mine" },
  { id: "free", rune: 3, text: "sections.free" },
  { id: "stored", rune: 8, text: "sections.stored" },
  { id: "offer", rune: 4, text: "sections.offer" },
  { id: "chest", rune: 10, text: "sections.chest" },
  { id: "lodgings", rune: 9, text: "sections.lodgings" },
  { id: "rooms", rune: 5, text: "sections.rooms" },
  { id: "inspection", rune: 7, text: "sections.inspection" },
];

let current = null;

function render(view) {
  if (current && current.mode !== view.mode) leaveViews();
  current = view;
  VIEWS[view.mode](view);
}

function leaveViews() {
  leaveHome();
  leaveChest();
  leaveStaff();
}

function openHouse({ locale, texts, view }) {
  const wasOpen = !byId("house").hidden;
  setTexts(locale, texts);
  setBookBusy(book, false);
  restBook(book);
  leaveViews();
  current = null;
  byId("house").hidden = false;
  render(view);
  playIntro(book, wasOpen ? "short" : "long");
  sealBurst(book, { count: wasOpen ? 16 : 34, force: 2 });
}

function takeState({ view, text, error }) {
  if (byId("house").hidden || !view) return;
  if (text) liftSlip(book);
  if (text && view.mode === "staff" && current?.mode === "staff") settleStaff(current, view);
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
  if (text && current) showToast("error", text);
}

function hideHouse() {
  restBook(book);
  leaveViews();
  clearSparks();
  current = null;
  byId("house").hidden = true;
}

function leaveHouse() {
  hideHouse();
  toGame("close");
}

setUpBook(book, { sections: SECTIONS, label: "sections.label", onChoose: (id) => TURNS[current.mode](id) });
for (const id of ["mine-list", "free-list", "stored-list", "chest-list", "bag-list", "lodging-list", "room-list"]) walkByArrows(byId(id), ".entry");
byId("leave").addEventListener("click", leaveHouse);
window.addEventListener("keydown", (event) => {
  if (event.key !== "Escape") return;
  event.preventDefault();
  if (!liftSlip(book)) leaveHouse();
});

fromGame(`${EVENTS}:open`, openHouse);
fromGame(`${EVENTS}:state`, takeState);
fromGame(`${EVENTS}:settled`, settle);
fromGame(`${EVENTS}:close`, hideHouse);

loadFonts();
toGame("ready");
