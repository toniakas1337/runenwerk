// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const Input = Core.service("input", ["lock", "release"]);
const Display = Core.service("display", ["open", "update", "settle", "close"]);
const Goods = require("./display.js");

const RESOURCE = "rw-pets";
const PAGE = `fw://resources/${RESOURCE}/page/index.html`;
const Z_INDEX = 151;
const INPUT_LOCK = "pets";
const WATCH_MS = 1000;
const SEEDS = 1000;

let view = -1;
let isReady = false;
let isOpen = false;
let isLocked = false;
let opening = null;
let staged = null;
let isWalking = false;
let isFlying = false;
let watcher = null;

function attempt(run, onTrouble = () => {}) {
  try {
    run();
  } catch (error) {
    console.error(`[${RESOURCE}] ${error?.stack ?? error}`);
    onTrouble();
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
  dropStage();
  if (!isOpen) return;
  attempt(() => pass("close"));
  isOpen = false;
  opening = null;
  attempt(() => Web.hideView(view));
  attempt(() => lockInput(false));
}

function close() {
  if (!isOpen && !staged) return;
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
  attempt(() => openWindow(data), hide);
  if (!isOpen) Events.emitServer(`${RESOURCE}:close`, "{}");
}

function orderFromStage(id, choice) {
  Events.emitServer(`${RESOURCE}:do`, JSON.stringify(Goods.readOrder(id, choice)));
}

function tryOnStage(id, look) {
  const trial = staged && Goods.readTrial(id, look, staged.view);
  if (trial) Events.emitServer(`${RESOURCE}:do`, JSON.stringify(trial));
}

function setStage(data) {
  if (!Goods.isShop(data) || isOpen || !Core.has("display")) return false;
  if (staged) {
    staged = data;
    Display.update(RESOURCE, Goods.readState(data));
    return true;
  }
  staged = data;
  attempt(() => {
    const session = { ...Goods.readScene(data), owner: RESOURCE, onBuy: orderFromStage, onPick: tryOnStage, onClose: leaveStage, onFail: giveWay };
    if (!Display.open(session)) staged = null;
  }, () => {
    staged = null;
  });
  return Boolean(staged);
}

function openWindow(data) {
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

function open(raw) {
  const data = { ...raw, seed: Math.floor(Math.random() * SEEDS) };
  if (setStage(data)) return;
  dropStage();
  openWindow(data);
}

function update(data) {
  if (staged) {
    staged = { ...staged, view: data.view };
    Display.update(RESOURCE, { ...Goods.readState(staged), text: data.text, error: data.error });
    return;
  }
  if (!isOpen) return;
  opening = { ...opening, view: data.view };
  pass("state", data);
}

function noteFlight() {
  const isUp = Broom.state()?.mountedOrTransitioning === true;
  if (isUp !== isFlying) {
    isFlying = isUp;
    Events.emitServer(`${RESOURCE}:air`, JSON.stringify({ isFlying }));
  }
  if (isWalking || isFlying) return;
  clearInterval(watcher);
  watcher = null;
}

function watchFlight(data) {
  isWalking = data.isWalking;
  if (!isWalking) return;
  isFlying = false;
  watcher ??= setInterval(() => attempt(noteFlight), WATCH_MS);
}

function settle(data) {
  if (staged) Display.settle(RESOURCE, data);
  else pass("settled", data);
}

Events.on(`${RESOURCE}:open`, safe(open));
Events.on(`${RESOURCE}:state`, safe(update));
Events.on(`${RESOURCE}:walking`, safe(watchFlight));
Events.on(`${RESOURCE}:settled`, safe(settle));
Events.on(`${RESOURCE}:close`, safe(hide));
Events.on("resourceStop", (name) => {
  if (!name || name === RESOURCE) hide();
});
