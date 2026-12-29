// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const RESOURCE = "rw-arrival";
const PAGE = "fw://resources/rw-arrival/page/index.html";
const Core = Imports.get("rw-core").core;
const Input = Core.service("input", ["lock", "release"]);
const LOCK = "hat";
const ROUTE_INTERVAL_MS = 2000;
const ROUTE_ATTEMPTS = 5;

let view = -1;
let isReady = false;
let isOpen = false;
let isLocked = false;
let intro = null;
let route = null;

function lockControls(wanted) {
  if (wanted === isLocked) return;
  if (wanted) Input.lock(RESOURCE, LOCK);
  else Input.release(RESOURCE, LOCK);
  isLocked = wanted;
}

function closeView() {
  isOpen = false;
  if (view >= 0) Web.hideView(view);
  lockControls(false);
}

function getView() {
  if (view >= 0) return view;
  try {
    view = Web.createView(PAGE, { visible: false, zIndex: 100 });
  } catch (err) {
    view = -1;
    return view;
  }
  if (view < 0) return view;

  Web.on(view, "ready", () => {
    isReady = true;
    if (isOpen && intro) Web.emit(view, "rw-arrival:hat", intro);
  });
  Web.on(view, "choice", (data) => {
    if (!isOpen) return;
    const choice = { wish: String(data?.wish ?? ""), alternative: String(data?.alternative ?? "") };
    Events.emitServer("rw-arrival:choice", JSON.stringify(choice));
  });
  Web.on(view, "done", closeView);
  return view;
}

function show(data) {
  intro = data || intro || {};
  if (getView() < 0) {
    Game.notify(String(intro.clientTexts?.cannotOpen ?? ""));
    return;
  }
  isOpen = true;
  Web.showView(view);
  Web.focusView(view);
  lockControls(true);
  if (isReady) Web.emit(view, "rw-arrival:hat", intro);
}

function pass(name, data) {
  if (isOpen && isReady) Web.emit(view, name, data || {});
}

function reportFacing() {
  let yaw = 0;
  try {
    yaw = Number(LocalPlayer.getControlRotation()?.yaw) || 0;
  } catch (err) {
    yaw = 0;
  }
  Events.emitServer("rw-arrival:facing", JSON.stringify({ yaw }));
}

function holdsRoute() {
  try {
    if (typeof Blips.route === "function" && Blips.route() === route.marker) return true;
    return Blips.setRoute(route.marker, route.text) === true;
  } catch (err) {
    return false;
  }
}

function keepRoute() {
  if (!route) return;
  route = holdsRoute() ? { ...route, held: true, misses: 0 } : { ...route, misses: route.misses + 1 };
  if (route.misses < ROUTE_ATTEMPTS) return;
  if (!route.held) Events.emitServer("rw-arrival:route", JSON.stringify({ marker: route.marker }));
  route = null;
}

function guideTo(data) {
  const marker = String(data?.marker ?? "");
  route = marker ? { marker, text: String(data?.text ?? ""), held: false, misses: 0 } : null;
  keepRoute();
}

Events.on("rw-arrival:hat", show);
Events.on("rw-arrival:route", guideTo);
Events.on("rw-arrival:house", (data) => pass("rw-arrival:house", data));
Events.on("rw-arrival:error", (data) => pass("rw-arrival:error", data));
Events.on("rw-arrival:facing", reportFacing);

setInterval(keepRoute, ROUTE_INTERVAL_MS);
getView();
