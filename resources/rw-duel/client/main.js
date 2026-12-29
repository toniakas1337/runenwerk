// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const RESOURCE = "rw-duel";
const PAGE = "fw://resources/rw-duel/page/index.html";
const CARD = "rw-duel:card";
const REQUEST = "rw-duel:request";
const STATE = "rw-duel:state";
const RESULT_MS = 6000;
const SET_RETRY_MS = 300;
const SET_TRIES = 20;
const STATES = { challenged: "challenged", challenging: "challenging", countdown: "duel", running: "duel" };
const ACTIONS = new Set(["challenge", "accept", "decline", "withdraw", "forfeit"]);

let view = -1;
let isReady = false;
let card = null;
let bound = [];
let ownSet = null;
let setTimer = null;
let endTimer = null;

function push() {
  if (!isReady || !card) return;
  Web.emit(view, CARD, { ...card.data, keys: card.keys, remaining: Math.max(0, card.until - Date.now()) });
}

function reportState() {
  const state = STATES[card?.data.kind] ?? "idle";
  Events.emit(STATE, { state, opponent: state === "idle" ? "" : String(card.data.name ?? "") });
}

function request(action) {
  if (ACTIONS.has(action)) Events.emitServer(REQUEST, JSON.stringify({ action }));
}

function releaseKeys() {
  for (const key of bound) {
    Key.unbind(key);
    Game.setKeySwallowed(key, false);
  }
  bound = [];
}

function bind(key, action) {
  if (!key || bound.includes(key)) return "";
  try {
    Key.bind(key, () => request(action));
  } catch (_) {
    return "";
  }
  Game.setKeySwallowed(key, true);
  bound = [...bound, key];
  return Key.getLabel(key);
}

function bindKeys(data) {
  releaseKeys();
  const keys = data.keys ?? {};
  if (data.kind === "challenged") return { accept: bind(keys.accept, "accept"), decline: bind(keys.decline, "decline") };
  if (data.kind === "challenging") return { withdraw: bind(keys.decline, "withdraw") };
  return {};
}

function selectSet(set, tries) {
  clearTimeout(setTimer);
  if (Spells.setCurrentLoadout(set) || tries <= 0) return;
  setTimer = setTimeout(() => selectSet(set, tries - 1), SET_RETRY_MS);
}

function takeDuelSet(data) {
  const set = Number(data?.set);
  if (!Number.isInteger(set)) return;
  if (ownSet === null) ownSet = Spells.currentLoadout();
  selectSet(set, SET_TRIES);
}

function dropDuelSet() {
  clearTimeout(setTimer);
  if (ownSet === null) return;
  Spells.setCurrentLoadout(ownSet);
  ownSet = null;
}

function clearFight() {
  Pvp.showMeter(null);
  Pvp.restoreReactions?.();
  dropDuelSet();
}

function hide() {
  clearTimeout(endTimer);
  releaseKeys();
  card = null;
  if (isReady) Web.emit(view, CARD, { kind: "off" });
  if (view >= 0) Web.hideView(view);
  reportState();
}

function show(data) {
  clearTimeout(endTimer);
  if (data.kind === "off") return hide();
  if (data.kind === "running") Pvp.showMeter(data.opponent);
  if (data.kind === "end") {
    clearFight();
    endTimer = setTimeout(hide, RESULT_MS);
  }
  card = { data, keys: bindKeys(data), until: Date.now() + (Number(data.remaining) || 0) };
  push();
  Web.showView(view);
  reportState();
}

function cleanUp() {
  clearFight();
  hide();
}

view = Web.createView(PAGE, { visible: false });
Web.on(view, "ready", () => {
  isReady = true;
  push();
});

Events.on(CARD, show);
Events.on("rw-duel:set", takeDuelSet);
Events.on("rw-duel:query", reportState);
Events.on("rw-duel:act", (data) => request(String(data?.action)));
Events.on("resourceStop", (name) => {
  if (!name || name === RESOURCE) cleanUp();
});
