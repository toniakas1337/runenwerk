// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const Input = Core.service("input", ["lock", "release"]);
const Display = Core.service("display", ["open", "update", "settle", "close"]);
const Goods = require("./display.js");

const RESOURCE = "rw-needs";
const PAGE = "fw://resources/rw-needs/page/index.html";
const OPEN = "rw-needs:open";
const STATE = "rw-needs:state";
const ERROR = "rw-needs:error";
const LOCK = "window";

let view = -1;
let isReady = false;
let isOpen = false;
let isLocked = false;
let state = null;
let staged = null;

function attempt(run, onTrouble = () => {}) {
  try {
    run();
  } catch (error) {
    console.error(`[${RESOURCE}] ${error?.stack ?? error}`);
    onTrouble();
  }
}

function lockControls(wanted) {
  if (wanted === isLocked) return;
  if (wanted) Input.lock(RESOURCE, LOCK);
  else Input.release(RESOURCE, LOCK);
  isLocked = wanted;
}

function hideView() {
  dropStage();
  if (!isOpen) return;
  isOpen = false;
  Web.hideView(view);
  lockControls(false);
}

function closeView() {
  if (!isOpen) return;
  hideView();
  Events.emitServer("rw-needs:close", "{}");
}

function dropStage() {
  if (!staged) return;
  staged = null;
  attempt(() => Display.close(RESOURCE));
}

function leaveStage() {
  staged = null;
  Events.emitServer(`${RESOURCE}:close`, "{}");
}

function giveWay() {
  const data = staged;
  staged = null;
  attempt(() => openWindow(data), hideView);
  if (!isOpen) Events.emitServer(`${RESOURCE}:close`, "{}");
}

function orderFromStage(id, choice) {
  Events.emitServer(`${RESOURCE}:request`, JSON.stringify(Goods.readOrder(id, choice)));
}

function setStage(data) {
  if (!Goods.isInn(data) || isOpen || !Core.has("display")) return false;
  if (staged) {
    staged = data;
    Display.update(RESOURCE, Goods.readState(data));
    return true;
  }
  staged = data;
  attempt(() => {
    const session = { ...Goods.readScene(data), owner: RESOURCE, onBuy: orderFromStage, onExtra: giveWay, onClose: leaveStage, onFail: giveWay };
    if (!Display.open(session)) staged = null;
  }, () => {
    staged = null;
  });
  return Boolean(staged);
}

function openWindow(data) {
  if (view < 0) return;
  state = data;
  if (isReady) Web.emit(view, OPEN, state);
  if (isOpen) return;
  isOpen = true;
  Web.showView(view);
  Web.focusView(view);
  lockControls(true);
}

function openView(data) {
  if (setStage(data)) return;
  dropStage();
  openWindow(data);
}

function takeState(data) {
  if (!staged) {
    pass(STATE, data);
    return;
  }
  staged = { ...staged, ...data };
  if (Goods.isInn(staged)) {
    Display.update(RESOURCE, { ...Goods.readState(staged), text: data.message });
    return;
  }
  const current = staged;
  dropStage();
  openWindow(current);
}

function takeError(data) {
  if (staged) Display.update(RESOURCE, { error: data.message });
  else pass(ERROR, data);
}

function end(data) {
  hideView();
  if (data?.message) Game.notify(String(data.message));
}

function pass(name, data) {
  if (isOpen && isReady) Web.emit(view, name, data || {});
}

function request(data) {
  if (isOpen) Events.emitServer("rw-needs:request", JSON.stringify(data ?? {}));
}

view = Web.createView(PAGE, { visible: false, zIndex: 140 });
Web.on(view, "ready", () => {
  isReady = true;
  if (isOpen) Web.emit(view, OPEN, state);
});
Web.on(view, "close", closeView);
Web.on(view, "request", request);

Events.on(OPEN, openView);
Events.on("rw-needs:off", end);
Events.on(STATE, takeState);
Events.on(ERROR, takeError);
Events.on("resourceStop", (name) => {
  if (!name || name === RESOURCE) hideView();
});
