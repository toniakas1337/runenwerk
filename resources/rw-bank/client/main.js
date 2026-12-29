// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const Input = Core.service("input", ["lock", "release"]);

const PAGE = "fw://resources/rw-bank/page/index.html";
const ORDERS = ["deposit", "withdraw", "check", "transfer"];
const REPLIES = ["rw-bank:state", "rw-bank:confirm", "rw-bank:error"];

let view = -1;
let isReady = false;
let isOpen = false;
let isLocked = false;
let state = null;

function lockControls(wanted) {
  if (wanted === isLocked) return;
  if (wanted) Input.lock("rw-bank", "counter");
  else Input.release("rw-bank", "counter");
  isLocked = wanted;
}

function hideView() {
  if (!isOpen) return;
  isOpen = false;
  Web.hideView(view);
  lockControls(false);
}

function closeView() {
  if (!isOpen) return;
  hideView();
  Events.emitServer("rw-bank:close", "{}");
}

function openView(data) {
  if (view < 0) return;
  state = data;
  if (isReady) Web.emit(view, "rw-bank:open", state);
  if (isOpen) return;
  isOpen = true;
  Web.showView(view);
  Web.focusView(view);
  lockControls(true);
}

function end(data) {
  hideView();
  if (data?.message) Game.notify(String(data.message));
}

function pass(name, data) {
  if (isOpen && isReady) Web.emit(view, name, data || {});
}

function order(name, data) {
  if (isOpen) Events.emitServer(`rw-bank:${name}`, JSON.stringify(data ?? {}));
}

view = Web.createView(PAGE, { visible: false, zIndex: 140 });
Web.on(view, "ready", () => {
  isReady = true;
  if (isOpen) Web.emit(view, "rw-bank:open", state);
});
Web.on(view, "close", closeView);
for (const name of ORDERS) Web.on(view, name, (data) => order(name, data));

Events.on("rw-bank:open", openView);
Events.on("rw-bank:off", end);
Events.on("rw-bank:yaw", () => {
  Events.emitServer("rw-bank:yaw", JSON.stringify({ yaw: Number(LocalPlayer.getControlRotation()?.yaw) || 0 }));
});
for (const name of REPLIES) Events.on(name, (data) => pass(name, data));
Events.on("resourceStop", (name) => {
  if (!name || name === "rw-bank") hideView();
});
