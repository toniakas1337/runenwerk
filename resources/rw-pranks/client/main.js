// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const Input = Core.service("input", ["lock", "release"]);
const Display = Core.service("display", ["open", "update", "settle", "close"]);
const Goods = require("./display.js");

const RESOURCE = "rw-pranks";
const PAGE = "fw://resources/rw-pranks/page/index.html";
const Z_INDEX = 152;
const INPUT_LOCK = "book";

let page = { view: -1, isReady: false, isOpen: false, data: null };
let isLocked = false;
let staged = null;
let canCatch = false;

function attempt(run, onTrouble = () => {}) {
  try {
    run();
  } catch (error) {
    console.error(`[${RESOURCE}] ${error?.stack ?? error}`);
    onTrouble();
  }
}

function lockInput(shouldLock) {
  if (shouldLock === isLocked) return;
  if (shouldLock) Input.lock(RESOURCE, INPUT_LOCK);
  else Input.release(RESOURCE, INPUT_LOCK);
  isLocked = shouldLock;
}

function pass(name, data) {
  if (page.isReady && page.isOpen) Web.emit(page.view, name, data ?? {});
}

function hide() {
  dropStage();
  if (!page.isOpen) return;
  attempt(() => pass("rw-pranks:close"));
  page = { ...page, isOpen: false, data: null };
  attempt(() => Web.hideView(page.view));
  attempt(() => lockInput(false));
}

function close() {
  if (!page.isOpen && !staged) return;
  hide();
  attempt(() => Events.emitServer("rw-pranks:close", "{}"));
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

function createPage() {
  page = { ...page, view: Web.createView(PAGE, { visible: false, zIndex: Z_INDEX }) };
  Web.on(page.view, "ready", safe(() => {
    page = { ...page, isReady: true };
    if (page.data) pass("rw-pranks:open", page.data);
  }));
  Web.on(page.view, "close", safe(close));
  Web.on(page.view, "do", safe((order) => {
    if (page.isOpen) Events.emitServer("rw-pranks:do", JSON.stringify(order ?? {}));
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
  attempt(() => openPage(data), hide);
  if (!page.isOpen) Events.emitServer(`${RESOURCE}:close`, "{}");
}

function orderFromStage(id, choice) {
  Events.emitServer(`${RESOURCE}:do`, JSON.stringify(Goods.readOrder(id, choice)));
}

function setStage(data) {
  if (!Goods.isShop(data) || page.isOpen || !Core.has("display")) return false;
  if (staged) {
    staged = data;
    Display.update(RESOURCE, Goods.readState(data));
    return true;
  }
  staged = data;
  attempt(() => {
    const session = { ...Goods.readScene(data), owner: RESOURCE, onBuy: orderFromStage, onClose: leaveStage, onFail: giveWay };
    if (!Display.open(session)) staged = null;
  }, () => {
    staged = null;
  });
  return Boolean(staged);
}

function openPage(data) {
  if (page.view < 0) createPage();
  page = { ...page, isOpen: true, data };
  lockInput(true);
  Web.showView(page.view);
  Web.focusView(page.view);
  pass("rw-pranks:open", data);
}

function open(data) {
  if (setStage(data)) return;
  dropStage();
  openPage(data);
}

function update(data) {
  if (!staged) {
    pass("rw-pranks:view", data);
    return;
  }
  staged = { ...staged, view: data.view };
  Display.update(RESOURCE, { ...Goods.readState(staged), text: data.text });
}

function refuse(data) {
  if (staged) Display.update(RESOURCE, { error: data.text });
  else pass("rw-pranks:refused", data);
}

function reportState() {
  Events.emit("rw-pranks:state", { canCatch });
}

Events.on("rw-pranks:open", safe(open));
Events.on("rw-pranks:view", safe(update));
Events.on("rw-pranks:refused", safe(refuse));
Events.on("rw-pranks:close", safe(hide));
Events.on("rw-pranks:rights", safe((data) => {
  canCatch = data?.canCatch === true;
  reportState();
}));
Events.on("rw-pranks:query", safe(reportState));
Events.on("rw-pranks:act", safe((data) => {
  if (data?.action === "catch") Events.emitServer("rw-pranks:catch", "{}");
}));
Events.on("resourceStop", (name) => {
  if (name && name !== RESOURCE) return;
  hide();
  canCatch = false;
  attempt(reportState);
});

Events.emitServer("rw-pranks:ready", "{}");
