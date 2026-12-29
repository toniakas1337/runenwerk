// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const Input = Core.service("input", ["lock", "release"]);
const Display = Core.service("display", ["open", "update", "settle", "close"]);
const Goods = require("./display.js");

const RESOURCE = "rw-alchemy";
const PAGE = `fw://resources/${RESOURCE}/page/index.html`;
const Z_INDEX = 142;
const INPUT_LOCK = "alchemy";
const REPLIES = ["stir", "spoiled"];

let view = -1;
let isReady = false;
let isOpen = false;
let isLocked = false;
let waiting = null;
let gatherTimer = null;
let staged = null;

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

function pass(name, data) {
  if (isReady) Web.emit(view, `${RESOURCE}:${name}`, data ?? {});
  else waiting = { name, data };
}

function hide() {
  dropStage();
  isOpen = false;
  if (view >= 0) Web.hideView(view);
  lockInput(false);
}

function close() {
  if (!isOpen) return;
  hide();
  Events.emitServer(`${RESOURCE}:close`, "{}");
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

function setStage(data) {
  if (!Goods.isShop(data) || isOpen || !Core.has("display")) return false;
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
  endGather();
  pass("open", data);
  if (isOpen) return;
  isOpen = true;
  Web.showView(view);
  Web.focusView(view);
  lockInput(true);
}

function open(data) {
  if (setStage(data)) return;
  dropStage();
  openWindow(data);
}

function takeState(data) {
  if (staged) {
    staged = { ...staged, ...data };
    Display.update(RESOURCE, { ...Goods.readState(staged), extras: Goods.readExtras(staged), text: data.text });
  } else if (isOpen) pass("state", data);
}

function takeError(data) {
  if (staged) Display.update(RESOURCE, { error: data.text });
  else if (isOpen) pass("error", data);
}

function endGather() {
  if (!gatherTimer) return;
  clearTimeout(gatherTimer);
  gatherTimer = null;
  pass("gathered");
  if (!isOpen) Web.hideView(view);
}

function gather(data) {
  if (view < 0 || isOpen) return;
  endGather();
  gatherTimer = setTimeout(safe(endGather), Number(data?.duration) + 2000);
  pass("gather", data);
  Web.showView(view);
}

function unlockWheel(data) {
  for (const lock of Array.isArray(data?.locks) ? data.locks : []) Doors.setLock(String(lock), true);
}

view = Web.createView(PAGE, { visible: false, zIndex: Z_INDEX });
Web.on(view, "ready", safe(() => {
  isReady = true;
  if (waiting) pass(waiting.name, waiting.data);
  waiting = null;
}));
Web.on(view, "close", safe(close));
Web.on(view, "do", safe((data) => {
  if (isOpen) Events.emitServer(`${RESOURCE}:do`, JSON.stringify(data ?? {}));
}));

Events.on(`${RESOURCE}:open`, safe(open));
Events.on(`${RESOURCE}:close`, safe(hide));
Events.on(`${RESOURCE}:gather`, safe(gather));
Events.on(`${RESOURCE}:gathered`, safe(endGather));
Events.on(`${RESOURCE}:locks`, safe(unlockWheel));
Events.on(`${RESOURCE}:state`, safe(takeState));
Events.on(`${RESOURCE}:error`, safe(takeError));
for (const name of REPLIES) Events.on(`${RESOURCE}:${name}`, safe((data) => isOpen && pass(name, data)));
Events.on("resourceStop", (name) => {
  if (!name || name === RESOURCE) hide();
});
