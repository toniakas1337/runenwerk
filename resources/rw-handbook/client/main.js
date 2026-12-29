// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const Input = Core.service("input", ["lock", "release"]);

const PAGE = "fw://resources/rw-handbook/page/index.html";
const REPORT_MAX = 300;

let view = -1;
let isReady = false;
let isOpen = false;
let isGreeted = false;
let isLocked = false;
let state = null;
let bound = "";
let chapter = "";

function lockControls(wanted) {
  if (wanted === isLocked || !Core.has("input")) return;
  if (wanted) Input.lock("rw-handbook", "handbook");
  else Input.release("rw-handbook", "handbook");
  isLocked = wanted;
}

function labelOf(name) {
  try {
    return Key.getLabel(name);
  } catch (_) {
    return name;
  }
}

function readContent() {
  return {
    chapter,
    key: Key.getLabel(state.key),
    keys: state.keys.map(([name, purpose]) => [labelOf(name), purpose]),
    serverName: state.serverName,
    rulebook: state.rulebook,
    locale: state.locale,
    texts: state.texts,
  };
}

function closeView() {
  if (!isOpen) return;
  isOpen = false;
  Web.hideView(view);
  lockControls(false);
}

function openView(data) {
  if (!state || isOpen || view < 0) return;
  chapter = String(data?.chapter ?? "");
  isOpen = true;
  Web.showView(view);
  Web.focusView(view);
  lockControls(true);
  if (isReady) Web.emit(view, "rw-handbook:open", readContent());
}

function bindKey(key) {
  if (key === bound) return;
  unbindKey();
  Key.bind(key, () => openView());
  bound = key;
}

function unbindKey() {
  if (bound) Key.unbind(bound);
  bound = "";
}

function takeState(data) {
  state = {
    key: String(data.key),
    keys: Array.isArray(data.keys) ? data.keys : [],
    serverName: String(data.serverName ?? ""),
    rulebook: String(data.rulebook ?? ""),
    locale: String(data.locale ?? ""),
    texts: data.texts ?? {},
  };
  bindKey(state.key);
  if (isGreeted) return;
  isGreeted = true;
  Game.notify(String(data.client?.greeting ?? "").replace("{key}", () => Key.getLabel(state.key)));
}

function loseState() {
  closeView();
  unbindKey();
  state = null;
}

function report(data) {
  const text = String(data?.text ?? "").replace(/\s+/g, " ").trim().slice(0, REPORT_MAX);
  closeView();
  if (text) Chat.send(`/report ${text}`);
}

view = Web.createView(PAGE, { visible: false, zIndex: 150 });
Web.on(view, "ready", () => {
  isReady = true;
  if (isOpen) Web.emit(view, "rw-handbook:open", readContent());
});
Web.on(view, "close", closeView);
Web.on(view, "report", report);

Events.on("rw-handbook:state", takeState);
Events.on("rw-handbook:open", openView);
Events.on("rw-handbook:off", loseState);
Events.on("resourceStop", (name) => {
  if (!name || name === "rw-handbook") loseState();
});
