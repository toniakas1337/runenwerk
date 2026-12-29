// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const PAGE = "fw://resources/rw-panel/page/index.html";
const Input = Imports.get("rw-core").core.service("input", ["lock", "release"]);
const LAYER = 160;
const SLOT = /\{(\w+)\}/g;

let view = -1;
let isReady = false;
let isOpen = false;
let isGreeted = false;
let isLocked = false;
let intro = null;
let bound = "";
let texts = {};

function text(key, values = {}) {
  return String(texts[key] ?? key).replace(SLOT, (slot, name) => (values[name] === undefined ? slot : String(values[name])));
}

function lockControls(shouldLock) {
  if (shouldLock === isLocked) return;
  if (shouldLock) Input.lock("rw-panel", "panel");
  else Input.release("rw-panel", "panel");
  isLocked = shouldLock;
}

function pass(name, data) {
  if (isReady && isOpen) Web.emit(view, name, data);
}

function closePanel() {
  if (!isOpen) return;
  pass("rw-panel:close", {});
  isOpen = false;
  Web.hideView(view);
  lockControls(false);
}

function forward(name) {
  Web.on(view, name, (data) => {
    if (!isOpen) return;
    const request = data && typeof data === "object" ? data : {};
    Events.emitServer(`rw-panel:${name}`, JSON.stringify(request));
  });
}

function getView() {
  if (view >= 0) return view;
  try {
    view = Web.createView(PAGE, { visible: false, zIndex: LAYER });
  } catch (err) {
    console.error(`[rw-panel] The page could not be created: ${err.message ?? err}`);
    view = -1;
    return view;
  }
  Web.on(view, "ready", () => {
    isReady = true;
    if (isOpen) Web.emit(view, "rw-panel:open", intro);
  });
  Web.on(view, "close", closePanel);
  forward("fetch");
  forward("act");
  return view;
}

function openPanel(data) {
  const { client, ...panel } = data;
  texts = client ?? texts;
  if (getView() < 0) {
    Game.notify(text("unavailable"));
    return;
  }
  intro = { ...panel, key: bound ? Key.getLabel(bound) : "" };
  isOpen = true;
  Web.showView(view);
  Web.focusView(view);
  lockControls(true);
  pass("rw-panel:open", intro);
}

function requestOpen() {
  if (!isOpen) Events.emitServer("rw-panel:open", "{}");
}

function unbindKey() {
  if (bound) Key.unbind(bound);
  bound = "";
}

function bindKey(key) {
  if (key === bound) return;
  unbindKey();
  Key.bind(key, requestOpen);
  bound = key;
}

function takeState(data) {
  texts = data.client ?? texts;
  bindKey(String(data.key));
  getView();
  if (isGreeted) return;
  isGreeted = true;
  Game.notify(text("greeting", { key: Key.getLabel(bound) }));
}

function lose() {
  closePanel();
  unbindKey();
}

function takeReply(data) {
  if (!data?.close) {
    pass("rw-panel:reply", data);
    return;
  }
  closePanel();
  if (data.text) Game.notify(String(data.text));
}

Events.on("rw-panel:state", takeState);
Events.on("rw-panel:open", openPanel);
Events.on("rw-panel:data", (data) => pass("rw-panel:data", data));
Events.on("rw-panel:reply", takeReply);
Events.on("rw-panel:off", lose);
Events.on("resourceStop", (name) => {
  if (!name || name === "rw-panel") lose();
});
