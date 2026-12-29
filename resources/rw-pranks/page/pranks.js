// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const BUSY_MS = 4000;

const kitBox = byId("kit");
let current = null;
let tab = "bag";
let busyTimer = 0;

function setBusy(isBusy) {
  window.clearTimeout(busyTimer);
  kitBox.classList.toggle("busy", isBusy);
  if (isBusy) busyTimer = window.setTimeout(() => setBusy(false), BUSY_MS);
}

function dispatch(order) {
  if (kitBox.classList.contains("busy")) return;
  setBusy(true);
  if (inGame) toGame("do", order);
  else playPreview(order);
}

function leaveDen() {
  if (inGame) toGame("close", {});
  else closeDen();
}

function switchTab(next) {
  tab = next;
  for (const button of byId("tabs").children) button.setAttribute("aria-selected", String(button.dataset.tab === tab));
  SHEETS[tab](current);
  byId("list").scrollTop = 0;
}

function showBook(view) {
  if (view.house) kitBox.dataset.house = view.house;
  showStanding(view);
  switchTab(tab);
}

const MODES = { book: showBook, shop: showShop, staff: showStaff, detention: showDuty };

function showView(view) {
  current = view;
  setBusy(false);
  stopCup();
  kitBox.dataset.mode = view.mode;
  byId("heading").textContent = t(`headings.${view.mode}`);
  byId("tabs").hidden = view.mode !== "book";
  byId("bomb").hidden = !["book", "detention"].includes(view.mode);
  byId("standing").hidden = false;
  byId("silver").hidden = true;
  MODES[view.mode](view);
}

function openDen({ locale, texts, view }) {
  setTexts(locale, texts);
  delete kitBox.dataset.house;
  stopFuse();
  tab = view.bag?.length || view.detention ? "bag" : "record";
  byId("den").hidden = false;
  playIntro(kitBox, "short");
  showView(view);
  byId("list").scrollTop = 0;
}

function takeView({ view, text }) {
  if (!current) return;
  showView(view);
  if (text) showToast("success", text);
}

function takeRefusal({ text }) {
  if (!current) return;
  setBusy(false);
  showToast("error", text);
  if (current.mode === "detention") startCup(current.duty.seconds);
}

function closeDen() {
  current = null;
  setBusy(false);
  stopFuse();
  stopCup();
  byId("den").hidden = true;
}

for (const button of byId("tabs").children) button.addEventListener("click", () => switchTab(button.dataset.tab));
byId("close").addEventListener("click", leaveDen);
window.addEventListener("keydown", (event) => {
  if (current && event.key === "Escape") leaveDen();
});

fromGame("rw-pranks:open", openDen);
fromGame("rw-pranks:view", takeView);
fromGame("rw-pranks:refused", takeRefusal);
fromGame("rw-pranks:close", closeDen);
toGame("ready", {});
