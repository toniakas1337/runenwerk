// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const Input = Core.service("input", ["lock", "release"]);

const RESOURCE = "rw-homework";
const PAGE = `fw://resources/${RESOURCE}/page/index.html`;
const Z_INDEX = 159;
const INPUT_LOCK = "homework";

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
  if (isReady && isOpen) Web.emit(view, `${RESOURCE}:${name}`, data ?? {});
}

function hide() {
  if (!isOpen) return;
  attempt(() => pass("close"));
  isOpen = false;
  opening = null;
  attempt(() => Web.hideView(view));
  attempt(() => lockInput(false));
}

function close() {
  if (!isOpen) return;
  hide();
  attempt(() => Events.emitServer(`${RESOURCE}:close`, "{}"));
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

function toServer(name) {
  return safe((data) => {
    if (isOpen && data && typeof data === "object") Events.emitServer(`${RESOURCE}:${name}`, JSON.stringify(data));
  });
}

function createView() {
  view = Web.createView(PAGE, { visible: false, zIndex: Z_INDEX });
  Web.on(view, "ready", safe(() => {
    isReady = true;
    if (opening) pass("open", opening);
  }));
  Web.on(view, "close", safe(close));
  Web.on(view, "do", toServer("do"));
  Web.on(view, "draft", toServer("draft"));
}

function open(data) {
  if (view < 0) createView();
  opening = data;
  isOpen = true;
  lockInput(true);
  Web.showView(view);
  Web.focusView(view);
  pass("open", data);
}

Events.on(`${RESOURCE}:open`, safe(open));
Events.on(`${RESOURCE}:state`, safe((data) => pass("state", data)));
Events.on(`${RESOURCE}:refusal`, safe((data) => pass("refusal", data)));
Events.on(`${RESOURCE}:close`, safe(hide));
Events.on("resourceStop", (name) => {
  if (!name || name === RESOURCE) hide();
});
