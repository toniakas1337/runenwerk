// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const Input = Core.service("input", ["lock", "release"]);

const RESOURCE = "rw-post";
const PAGE = "fw://resources/rw-post/page/index.html";
const HOWLER_PAGE = "fw://resources/rw-post/page/howler.html";
const Z_INDEX = 146;
const HOWLER_Z_INDEX = 160;
const INPUT_LOCK = "mailbox";
const ORDERS = ["write", "read", "act", "review"];
const REPLIES = ["rw-post:state", "rw-post:letter", "rw-post:sent", "rw-post:done", "rw-post:error", "rw-post:reports"];

let view = -1;
let isReady = false;
let isOpen = false;
let isLocked = false;
let opening = null;
let howlerView = -1;
let isHowlerReady = false;
let shouts = [];

function lockControls(wanted) {
  if (wanted === isLocked) return;
  if (wanted) Input.lock(RESOURCE, INPUT_LOCK);
  else Input.release(RESOURCE, INPUT_LOCK);
  isLocked = wanted;
}

function hide() {
  if (!isOpen) return;
  isOpen = false;
  Web.hideView(view);
  lockControls(false);
}

function order(name, data) {
  if (isOpen) Events.emitServer(`rw-post:${name}`, JSON.stringify(data ?? {}));
}

function createMailbox() {
  view = Web.createView(PAGE, { visible: false, zIndex: Z_INDEX });
  Web.on(view, "ready", () => {
    isReady = true;
    if (isOpen) Web.emit(view, "rw-post:open", opening);
  });
  Web.on(view, "close", hide);
  for (const name of ORDERS) Web.on(view, name, (data) => order(name, data));
}

function open(data) {
  if (view < 0) createMailbox();
  opening = data;
  if (isReady) Web.emit(view, "rw-post:open", opening);
  if (isOpen) return;
  isOpen = true;
  Web.showView(view);
  Web.focusView(view);
  lockControls(true);
}

function pass(name, data) {
  if (isOpen && isReady) Web.emit(view, name, data ?? {});
  else if (data?.message) Game.notify(String(data.message));
}

function playNext() {
  if (!isHowlerReady || !shouts.length) return;
  Web.showView(howlerView);
  Web.emit(howlerView, "rw-post:shout", shouts[0]);
}

function endShout() {
  shouts = shouts.slice(1);
  if (shouts.length) playNext();
  else Web.hideView(howlerView);
}

function createHowler() {
  howlerView = Web.createView(HOWLER_PAGE, { visible: false, zIndex: HOWLER_Z_INDEX });
  Web.on(howlerView, "ready", () => {
    isHowlerReady = true;
    playNext();
  });
  Web.on(howlerView, "finished", endShout);
}

function shout(data) {
  if (howlerView < 0) createHowler();
  shouts = [...shouts, data];
  if (shouts.length === 1) playNext();
}

Events.on("rw-post:open", open);
Events.on("rw-post:off", hide);
Events.on("rw-post:shout", shout);
for (const name of REPLIES) Events.on(name, (data) => pass(name, data));
Events.on("resourceStop", (name) => {
  if (name && name !== RESOURCE) return;
  hide();
  if (howlerView >= 0) Web.hideView(howlerView);
});
