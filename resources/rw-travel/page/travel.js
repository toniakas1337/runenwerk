// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const EVENTS = "rw-travel";
const VIEWS = { floo: showNetwork, stop: showNetwork, staff: showStaff };

let current = null;

function render(view) {
  current = view;
  VIEWS[view.mode](view);
}

function leaveViews() {
  leaveNetwork();
  leaveStaff();
}

function openTravel({ locale, texts, view }) {
  setTexts(locale, texts);
  inFlight = false;
  leaveViews();
  dropRide();
  byId("hearth").dataset.mode = view.mode;
  byId("travel").hidden = false;
  drawDevice(view.mode);
  render(view);
  playIntro(byId("hearth"), "long");
  sparkBurst(...centerOf(byId("center")), { count: 34, force: 2, color: view.mode === "floo" ? "126,226,160" : SPARK_GOLD });
}

function takeState({ view, text, error }) {
  if (!current || !view) return;
  render(view);
  if (text) showToast("success", text);
  if (!error) return;
  shudder(byId("center"));
  showToast("error", error);
}

function settle({ text }) {
  inFlight = false;
  if (text && current) showToast("error", text);
}

function depart(trip) {
  current = null;
  leaveViews();
  clearSparks();
  byId("travel").hidden = true;
  startRide(trip);
}

function hideTravel() {
  current = null;
  inFlight = false;
  leaveViews();
  dropRide();
  clearSparks();
  document.querySelector(".toasts")?.replaceChildren();
  byId("hearth").classList.remove("open");
  byId("travel").hidden = true;
}

function leaveTravel() {
  if (!byId("ride").hidden) return;
  hideTravel();
  toGame("close");
}

byId("leave").addEventListener("click", leaveTravel);
window.addEventListener("keydown", (event) => {
  if (event.key !== "Escape") return;
  event.preventDefault();
  leaveTravel();
});

fromGame(`${EVENTS}:open`, openTravel);
fromGame(`${EVENTS}:state`, takeState);
fromGame(`${EVENTS}:settled`, settle);
fromGame(`${EVENTS}:depart`, depart);
fromGame(`${EVENTS}:arrive`, endRide);
fromGame(`${EVENTS}:close`, hideTravel);

loadFonts().then(() => {
  if (network) drawThreads();
});
toGame("ready");
