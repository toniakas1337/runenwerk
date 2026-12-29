// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const EVENTS = "rw-trade";
const VIEWS = { people: showPeople, waiting: showWaiting, trade: showTrade, shop: showCounter, keeper: showCounter, staff: showStaff };
const SECTIONS = [
  { id: "goods", rune: 9 },
  { id: "bag", rune: 10 },
  { id: "people", rune: 4 },
  { id: "trade", rune: 3 },
  { id: "shop", rune: 8 },
  { id: "staff", rune: 7 },
];

let current = null;
let isFirstOpening = true;

function render(view) {
  const isKeeper = view.mode === "keeper";
  current = view;
  showBookmarks(book, isKeeper ? ["goods", "bag"] : []);
  byId("hint").textContent = t(view.mode === "trade" ? "hint.cancel" : "hint.close");
  byId("leave").textContent = t(view.mode === "trade" ? "cancel" : "close");
  VIEWS[view.mode](view);
}

function leaveViews() {
  leavePeople();
  leaveTrade();
  leaveCounter();
  leaveStaff();
}

function openMarket({ locale, texts, view, text }) {
  const wasOpen = !byId("market").hidden;
  const isWaiting = view.mode === "waiting" && current?.mode === "people";
  setTexts(locale, texts);
  dropOrders();
  if (current?.mode !== view.mode && !isWaiting) leaveViews();
  byId("market").hidden = false;
  if (!wasOpen) {
    playIntro(book, isFirstOpening ? "long" : "short");
    isFirstOpening = false;
  }
  render(view);
  sealBurst(book, { count: wasOpen ? 16 : 34, force: 2 });
  if (text) showToast("success", text);
}

function takeState({ view, text, error }) {
  if (byId("market").hidden || !view) return;
  if (error) dropWishes();
  render(view);
  if (text) {
    showToast("success", text);
    sealBurst(book, { count: 36, force: 2.2 });
  }
  if (error) {
    refuseOnBook(book);
    showToast("error", error);
  }
}

function settle({ text }) {
  takeNext();
  if (!text || !current) return;
  render(current);
  showToast("error", text);
}

function hideMarket() {
  dropOrders();
  leaveViews();
  clearSparks();
  restBook(book);
  current = null;
  byId("market").hidden = true;
}

function leaveMarket() {
  hideMarket();
  toGame("close");
}

setUpBook(book, { sections: SECTIONS.map(({ id, rune }) => ({ id, rune, text: `sections.${id}` })), label: "sections.label", onChoose: turnKeeper });
byId("leave").addEventListener("click", leaveMarket);
window.addEventListener("keydown", (event) => {
  if (event.key !== "Escape") return;
  event.preventDefault();
  if (!liftSlip(book)) leaveMarket();
});

fromGame(`${EVENTS}:open`, openMarket);
fromGame(`${EVENTS}:state`, takeState);
fromGame(`${EVENTS}:settled`, settle);
fromGame(`${EVENTS}:done`, ({ text }) => finishTrade(text));
fromGame(`${EVENTS}:close`, hideMarket);

loadFonts();
toGame("ready");
