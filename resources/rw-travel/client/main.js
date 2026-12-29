// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const Input = Core.service("input", ["lock", "release"]);

const RESOURCE = "rw-travel";
const PAGE = `fw://resources/${RESOURCE}/page/index.html`;
const Z_INDEX = 144;
const INPUT_LOCK = "travel";
const FADE_MS = 1100;
const PATIENCE_MS = 135000;

let view = -1;
let isReady = false;
let isOpen = false;
let isLocked = false;
let isRiding = false;
let opening = null;
let timer = null;

function attempt(run) {
  try {
    run();
  } catch (error) {
    console.error(`[${RESOURCE}] ${error?.stack ?? error}`);
  }
}

function lockInput(wanted) {
  if (wanted === isLocked) return;
  if (wanted) Input.lock(RESOURCE, INPUT_LOCK);
  else Input.release(RESOURCE, INPUT_LOCK);
  isLocked = wanted;
}

function pass(name, data) {
  if (isReady && isOpen) Web.emit(view, `${RESOURCE}:${name}`, data ?? {});
}

function stopTimer() {
  if (timer) clearTimeout(timer);
  timer = null;
}

function hide() {
  stopTimer();
  if (!isOpen) return;
  attempt(() => pass("close"));
  isOpen = false;
  isRiding = false;
  opening = null;
  attempt(() => Web.hideView(view));
  attempt(() => lockInput(false));
}

function close() {
  if (!isOpen || isRiding) return;
  hide();
  attempt(() => Events.emitServer(`${RESOURCE}:close`, "{}"));
}

function safe(run) {
  return (...values) => {
    try {
      run(...values);
    } catch (error) {
      console.error(`[${RESOURCE}] ${error?.stack ?? error}`);
      hide();
    }
  };
}

function createView() {
  view = Web.createView(PAGE, { visible: false, zIndex: Z_INDEX });
  Web.on(view, "ready", safe(() => {
    isReady = true;
    if (opening) pass("open", opening);
  }));
  Web.on(view, "close", safe(close));
  Web.on(view, "do", safe((order) => {
    if (isOpen && !isRiding && order && typeof order === "object") Events.emitServer(`${RESOURCE}:do`, JSON.stringify(order));
  }));
}

function open(data) {
  if (isRiding) return;
  stopTimer();
  if (view < 0) createView();
  opening = data;
  if (!isOpen) {
    isOpen = true;
    lockInput(true);
    Web.showView(view);
    Web.focusView(view);
  }
  pass("open", data);
}

function update(data) {
  if (!isOpen) return;
  opening = { ...opening, view: data.view };
  pass("state", data);
}

function depart(data) {
  if (!isOpen) {
    isOpen = true;
    lockInput(true);
    Web.showView(view);
    Web.focusView(view);
  }
  isRiding = true;
  pass("depart", data);
  stopTimer();
  timer = setTimeout(safe(hide), Number(data.durationMs) + PATIENCE_MS);
}

function arrive(data) {
  if (!isRiding) return;
  pass("arrive", data);
  stopTimer();
  timer = setTimeout(safe(hide), FADE_MS);
}

Events.on(`${RESOURCE}:open`, safe(open));
Events.on(`${RESOURCE}:state`, safe(update));
Events.on(`${RESOURCE}:depart`, safe(depart));
Events.on(`${RESOURCE}:arrive`, safe(arrive));
Events.on(`${RESOURCE}:settled`, safe((data) => pass("settled", data)));
Events.on(`${RESOURCE}:close`, safe(hide));
Events.on("resourceStop", (name) => {
  if (!name || name === RESOURCE) hide();
});
