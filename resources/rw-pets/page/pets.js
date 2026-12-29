// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const EVENTS = "rw-pets";
const VIEWS = { home: showHome, shop: showShop, staff: showStaff };
const TURNS = { home: turnHome, staff: turnStaff };
const SECTIONS = [
  { id: "pet", rune: 0, text: "sections.pet" },
  { id: "near", rune: 3, text: "sections.near" },
  { id: "shop", rune: 8, text: "title" },
  { id: "stalls", rune: 9, text: "staff.shops" },
  { id: "names", rune: 5, text: "staff.animals" },
];

let current = null;

function render(view) {
  current = view;
  VIEWS[view.mode](view);
}

function leaveViews() {
  leaveHome();
  leaveShop();
  leaveStaff();
}

function openDen({ locale, texts, view }) {
  const wasOpen = !byId("den").hidden;
  const isSameMode = current?.mode === view.mode;
  setTexts(locale, texts);
  dropOrders();
  if (wasOpen && isSameMode) {
    render(view);
    return;
  }
  restBook(book);
  leaveViews();
  setBookSlim(book, view.mode === "shop");
  document.body.dataset.mode = view.mode;
  byId("den").hidden = false;
  render(view);
  playIntro(book, wasOpen ? "short" : "long");
  sealBurst(book, { count: wasOpen ? 16 : 34, force: 2 });
  if (view.mode === "shop" && view.kinds.length) tryOn();
}

function takeState({ view, text, error }) {
  if (byId("den").hidden || !view) return;
  if (text) {
    liftSlip(book);
    newStall.set("");
    if (view.mode === "shop") settleShop(current, view);
  }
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
  takeNext();
  if (text && current) showToast("error", text);
}

function hideDen() {
  dropOrders();
  restBook(book);
  leaveViews();
  clearSparks();
  current = null;
  byId("den").hidden = true;
}

function leaveDen() {
  hideDen();
  toGame("close");
}

setUpBook(book, { sections: SECTIONS, label: "sections.label", onChoose: (id) => TURNS[current.mode](id) });
byId("leave").addEventListener("click", leaveDen);
window.addEventListener("keydown", (event) => {
  if (event.key !== "Escape") return;
  event.preventDefault();
  if (!liftSlip(book)) leaveDen();
});

fromGame(`${EVENTS}:open`, openDen);
fromGame(`${EVENTS}:state`, takeState);
fromGame(`${EVENTS}:settled`, settle);
fromGame(`${EVENTS}:close`, hideDen);

loadFonts();
toGame("ready");
