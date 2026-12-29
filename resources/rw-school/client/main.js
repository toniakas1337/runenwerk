// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const Input = Core.service("input", ["lock", "release"]);

const RESOURCE = "rw-school";
const PAGE = "fw://resources/rw-school/page/index.html";
const Z_INDEX = 148;
const DEFAULT_KEY = "f8";
const INPUT_LOCK = "schoolbook";
const PRACTICE = "rw_practice";
const OUTCOMES = ["completed", "failed", "cancelled"];
const TEXT_SLOT = /\{(\w+)\}/g;

let view = -1;
let isReady = false;
let isOpen = false;
let isGreeted = false;
let isLocked = false;
let hasReportedLooks = false;
let opening = null;
let boundKey = "";
let practice = null;
let locale = "";
let texts = {};
let clientTexts = {};

function attempt(run) {
  try {
    return run();
  } catch (error) {
    console.error(`[${RESOURCE}] ${error?.stack ?? error}`);
    return undefined;
  }
}

function text(key, values) {
  const template = clientTexts[key];
  if (typeof template !== "string") return key;
  return template.replace(TEXT_SLOT, (slot, name) => (values?.[name] === undefined ? slot : String(values[name])));
}

function lockInput(shouldLock) {
  if (shouldLock === isLocked) return;
  if (shouldLock) Input.lock(RESOURCE, INPUT_LOCK);
  else Input.release(RESOURCE, INPUT_LOCK);
  isLocked = shouldLock;
}

function pass(name, data) {
  if (isReady && isOpen) Web.emit(view, name, data ?? {});
}

function reportClosed() {
  Events.emitServer("rw-school:close", "{}");
}

function release() {
  const wasOpen = isOpen;
  attempt(() => pass("rw-school:close", {}));
  isOpen = false;
  attempt(() => view >= 0 && Web.hideView(view));
  attempt(() => lockInput(false));
  if (wasOpen) attempt(reportClosed);
}

function safe(run) {
  return (...values) => {
    try {
      run(...values);
    } catch (error) {
      console.error(`[${RESOURCE}] ${error?.stack ?? error}`);
      release();
    }
  };
}

function hide() {
  if (!isOpen) return;
  pass("rw-school:close", {});
  isOpen = false;
  Web.hideView(view);
  lockInput(false);
  reportClosed();
}

function forward(name) {
  Web.on(view, name, safe((data) => {
    if (!isOpen) return;
    const order = data && typeof data === "object" ? data : {};
    Events.emitServer(`rw-school:${name}`, JSON.stringify(order));
  }));
}

function getView() {
  if (view >= 0) return view;
  try {
    view = Web.createView(PAGE, { visible: false, zIndex: Z_INDEX });
  } catch (error) {
    console.error(`[${RESOURCE}] The page could not be created: ${error.message ?? error}`);
    view = -1;
    return view;
  }
  Web.on(view, "ready", safe(() => {
    isReady = true;
    if (isOpen) Web.emit(view, "rw-school:open", opening);
  }));
  Web.on(view, "close", safe(hide));
  forward("get");
  forward("do");
  return view;
}

function isPractising() {
  return Boolean(practice) && Boolean(attempt(() => SpellLearning.state()));
}

function openBook(data) {
  if (isPractising()) {
    reportClosed();
    return;
  }
  if (getView() < 0) {
    reportClosed();
    Game.notify(text("openFailed"));
    return;
  }
  opening = { ...data, key: boundKey ? Key.getLabel(boundKey) : "", locale, texts };
  isOpen = true;
  Web.showView(view);
  Web.focusView(view);
  lockInput(true);
  pass("rw-school:open", opening);
}

function ask() {
  if (!isOpen && !isPractising()) Events.emitServer("rw-school:open", "{}");
}

function unbindKey() {
  if (boundKey) Key.unbind(boundKey);
  boundKey = "";
}

function bindKey(key) {
  if (key === boundKey) return;
  unbindKey();
  Key.bind(key, safe(ask));
  boundKey = key;
}

function readLooks() {
  try {
    const names = SpellLearning.supportedSpells();
    return Array.isArray(names) ? names.map(String) : [];
  } catch (_) {
    return [];
  }
}

function reportLooks(isRequired) {
  if (hasReportedLooks) return;
  const names = readLooks();
  if (!names.length && !isRequired) return;
  hasReportedLooks = true;
  Events.emitServer("rw-school:looks", JSON.stringify({ names }));
}

function readTable(table) {
  return table && typeof table === "object" ? table : {};
}

function takeState(data) {
  locale = String(data?.locale ?? "");
  texts = readTable(data?.texts);
  clientTexts = readTable(data?.clientTexts);
  bindKey(String(data?.key || DEFAULT_KEY).toLowerCase());
  getView();
  reportLooks(true);
  if (isGreeted) return;
  isGreeted = true;
  Game.notify(text("keyHint", { key: Key.getLabel(boundKey) }));
}

function reportResult(id, status, reason) {
  Events.emitServer("rw-school:practice:result", JSON.stringify({ id, status, reason: String(reason ?? "") }));
}

function nameLesson(data) {
  const title = String(data.title ?? "");
  return data.rounds > 1 ? text("round", { title, round: data.round, rounds: data.rounds }) : title;
}

function describe(data) {
  const chaser = Number(data.chaser);
  const lesson = { title: nameLesson(data), chaser: { story: chaser, easy: chaser, normal: chaser, hard: chaser } };
  if (data.look && readLooks().includes(data.look)) return { ...lesson, look: data.look };
  const checkpoints = Array.isArray(data.checkpoints) ? data.checkpoints : [];
  const drawn = { ...lesson, path: data.path, finalButton: data.finalButton, stroke: data.stroke };
  if (!checkpoints.length) return drawn;
  return { ...drawn, checkpoints: checkpoints.map((point) => ({ at: point.at, button: point.button, window: point.window })) };
}

function clearPractice() {
  practice = null;
  attempt(() => SpellLearning.undefine(PRACTICE));
}

function fail(id, reason) {
  clearPractice();
  reportResult(id, "error", reason);
}

function startPractice(id, data) {
  hide();
  if (SpellLearning.state()) {
    reportResult(id, "error", "busy");
    return;
  }
  if (practice) reportResult(practice.id, "cancelled", "lost");
  attempt(() => SpellLearning.undefine(PRACTICE));
  practice = { id, request: null };
  const lesson = SpellLearning.define(PRACTICE, describe(data));
  if (!lesson.ok) {
    fail(id, lesson.reason);
    return;
  }
  const request = SpellLearning.start(PRACTICE);
  if (!request.started) {
    fail(id, request.reason);
    return;
  }
  if (practice) practice = { id, request: request.requestId };
}

function beginPractice(data) {
  const id = data?.id;
  try {
    startPractice(id, data);
  } catch (error) {
    console.error(`[${RESOURCE}] ${error?.stack ?? error}`);
    release();
    fail(id, error?.message ?? "unavailable");
  }
}

function endPractice(result) {
  if (!practice || (practice.request !== null && result?.requestId !== practice.request)) return;
  const { id } = practice;
  clearPractice();
  reportResult(id, OUTCOMES.includes(result?.status) ? result.status : "cancelled", result?.reason);
}

function cancelPractice(data) {
  if (!practice || practice.id !== data?.id || practice.request === null) return;
  if (SpellLearning.cancel(practice.request) || SpellLearning.state()) return;
  const { id } = practice;
  clearPractice();
  reportResult(id, "cancelled", "lost");
}

function tell(name) {
  return (data) => {
    if (isOpen && isReady) pass(name, data);
    else if (data?.text) Game.notify(String(data.text));
  };
}

function lose() {
  release();
  attempt(unbindKey);
}

Events.on("rw-school:state", safe(takeState));
Events.on("rw-school:open", safe(openBook));
Events.on("rw-school:data", safe((data) => pass("rw-school:data", data)));
Events.on("rw-school:reply", safe(tell("rw-school:reply")));
Events.on("rw-school:notice", safe(tell("rw-school:notice")));
Events.on("rw-school:practice", beginPractice);
Events.on("rw-school:practice:cancel", safe(cancelPractice));
Events.on("spellLearningFinished", safe(endPractice));
Events.on("resourceStop", (name) => {
  if (!name || name === RESOURCE) lose();
});

attempt(() => reportLooks(false));
