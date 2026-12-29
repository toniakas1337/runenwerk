// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const Input = Core.service("input", ["lock", "release"]);

const RESOURCE = "rw-paper";
const PAGE = `fw://resources/${RESOURCE}/page/index.html`;
const Z_INDEX = 158;
const INPUT_LOCK = "paper";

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

function lockInput(wanted) {
  if (wanted === isLocked) return;
  if (wanted) Input.lock(RESOURCE, INPUT_LOCK);
  else Input.release(RESOURCE, INPUT_LOCK);
  isLocked = wanted;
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

function createView() {
  view = Web.createView(PAGE, { visible: false, zIndex: Z_INDEX });
  Web.on(view, "ready", safe(() => {
    isReady = true;
    if (opening) pass("open", opening);
  }));
  Web.on(view, "close", safe(close));
  Web.on(view, "do", safe((order) => {
    if (isOpen && order && typeof order === "object") Events.emitServer(`${RESOURCE}:do`, JSON.stringify(order));
  }));
  Web.on(view, "draft", safe((draft) => {
    if (draft && typeof draft === "object") Events.emitServer(`${RESOURCE}:draft`, JSON.stringify(draft));
  }));
}

function open(data) {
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
  opening = { ...opening, view: data.view, issue: data.issue };
  pass("state", data);
}

Events.on(`${RESOURCE}:open`, safe(open));
Events.on(`${RESOURCE}:state`, safe(update));
Events.on(`${RESOURCE}:saved`, safe((data) => pass("saved", data)));
Events.on(`${RESOURCE}:settled`, safe((data) => pass("settled", data)));
Events.on(`${RESOURCE}:close`, safe(hide));
Events.on("resourceStop", (name) => {
  if (!name || name === RESOURCE) hide();
});
