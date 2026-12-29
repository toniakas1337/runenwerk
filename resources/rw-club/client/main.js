// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const Input = Core.service("input", ["lock", "release"]);

const RESOURCE = "rw-club";
const PAGE = "fw://resources/rw-club/page/index.html";
const Z_INDEX = 149;
const INPUT_LOCK = "club";

let view = -1;
let isReady = false;
let isOpen = false;
let isLocked = false;
let opening = null;

function attempt(run) {
  try {
    run();
  } catch (error) {
    console.error(`[${RESOURCE}] ${error?.stack ?? error}`);
  }
}

function lockInput(shouldLock) {
  if (shouldLock === isLocked) return;
  if (shouldLock) Input.lock(RESOURCE, INPUT_LOCK);
  else Input.release(RESOURCE, INPUT_LOCK);
  isLocked = shouldLock;
}

function pass(name, data) {
  if (isReady && isOpen) Web.emit(view, name, data ?? {});
}

function hide() {
  if (!isOpen) return;
  attempt(() => pass("rw-club:close", {}));
  isOpen = false;
  opening = null;
  attempt(() => Web.hideView(view));
  attempt(() => lockInput(false));
}

function close() {
  if (!isOpen) return;
  hide();
  attempt(() => Events.emitServer("rw-club:close", "{}"));
}

function safe(run) {
  return (...values) => {
    try {
      run(...values);
    } catch (error) {
      console.error(`[${RESOURCE}] ${error?.stack ?? error}`);
      close();
    }
  };
}

function createView() {
  view = Web.createView(PAGE, { visible: false, zIndex: Z_INDEX });
  Web.on(view, "ready", safe(() => {
    isReady = true;
    if (opening) pass("rw-club:open", opening);
  }));
  Web.on(view, "close", safe(close));
  Web.on(view, "do", safe((order) => {
    if (isOpen && order && typeof order === "object") Events.emitServer("rw-club:do", JSON.stringify(order));
  }));
}

function open(data) {
  if (view < 0) createView();
  opening = data;
  isOpen = true;
  lockInput(true);
  Web.showView(view);
  Web.focusView(view);
  pass("rw-club:open", data);
}

function update(data) {
  if (!isOpen) return;
  opening = { ...opening, view: data.view };
  pass("rw-club:view", data);
}

Events.on("rw-club:open", safe(open));
Events.on("rw-club:view", safe(update));
Events.on("rw-club:refusal", safe((data) => pass("rw-club:refusal", data)));
Events.on("rw-club:close", safe(hide));
Events.on("resourceStop", (name) => {
  if (!name || name === RESOURCE) hide();
});
