// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const Input = Core.service("input", ["lock", "release"]);

const RESOURCE = "rw-housetasks";
const PAGE = "fw://resources/rw-housetasks/page/index.html";
const Z_INDEX = 157;
const INPUT_LOCK = "housetasks";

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
  attempt(() => pass("rw-housetasks:close", {}));
  isOpen = false;
  opening = null;
  attempt(() => Web.hideView(view));
  attempt(() => lockInput(false));
}

function close() {
  if (!isOpen) return;
  hide();
  attempt(() => Events.emitServer("rw-housetasks:close", "{}"));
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
    if (opening) pass("rw-housetasks:open", opening);
  }));
  Web.on(view, "close", safe(close));
  Web.on(view, "do", safe((order) => {
    if (isOpen && order && typeof order === "object") Events.emitServer("rw-housetasks:do", JSON.stringify(order));
  }));
}

function open(data) {
  if (view < 0) createView();
  opening = data;
  isOpen = true;
  lockInput(true);
  Web.showView(view);
  Web.focusView(view);
  pass("rw-housetasks:open", data);
}

function update(data) {
  if (!isOpen) return;
  opening = { ...opening, view: data.view };
  pass("rw-housetasks:view", data);
}

Events.on("rw-housetasks:open", safe(open));
Events.on("rw-housetasks:view", safe(update));
Events.on("rw-housetasks:refusal", safe((data) => pass("rw-housetasks:refusal", data)));
Events.on("rw-housetasks:close", safe(hide));
Events.on("resourceStop", (name) => {
  if (!name || name === RESOURCE) hide();
});
