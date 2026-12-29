// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const WorldMap = Core.service("map", ["open"]);

const RESOURCE = "rw-pause";
const PAGE = `fw://resources/${RESOURCE}/page/index.html`;
const Z_INDEX = 139;
const ESCAPE = "escape";
const TICK_MS = 100;
const DRAW_TICKS = 10;
const FIRST_DRAW_TICKS = 25;
const RENEWALS_MAX = 2;
const WINDOW_WAIT_MS = 2000;
const PULSE_TICKS = 40;
const QUIET_MS = 300;
const JUMP_CM = 2000;
const LAST_SECONDS_MS = 10000;
const DOWNED_GRACE_MS = 5000;
const SETTLE_MS = 500;
const HURT_MIN = 1;
const MAP = "map";
const HOTKEYS = [MAP, "inventory", "gear"];
const ALARMING = ["challenged", "duel"];

let view = -1;
let isReady = false;
let hasEscape = false;
let isHolding = false;
let isOpen = false;
let isDrawn = false;
let isAsking = false;
let isEscapeHeld = false;
let hasDrawn = false;
let openedAt = 0;
let renewals = 0;
let quietUntil = 0;
let turn = 0;
let silence = 0;
let busyAt = 0;
let downedUntil = 0;
let state = null;
let scene = { place: "", time: null, timeAt: 0 };
let restart = null;
let duel = "idle";
let body = { health: null, position: null };
let bound = [];
let locks = [];

function attempt(run) {
  try {
    run();
    return true;
  } catch (error) {
    console.error(`[${RESOURCE}] ${error?.stack ?? error}`);
    return false;
  }
}

function pass(name, data) {
  if (isReady && isOpen) Web.emit(view, `${RESOURCE}:${name}`, data ?? {});
}

function takeViewAway() {
  if (attempt(() => Web.hideView(view))) return;
  isReady = false;
  attempt(() => Web.destroyView(view));
  view = -1;
}

function close(reason) {
  if (!isOpen) return;
  console.info(`[${RESOURCE}] The letter closes: ${reason}`);
  attempt(() => pass("close"));
  isOpen = false;
  isAsking = false;
  busyAt = Date.now();
  takeViewAway();
  attempt(updateHold);
}

function mayHold() {
  return isReady && hasEscape && Boolean(state);
}

function updateHold() {
  const wanted = mayHold();
  if (wanted === isHolding) return;
  Game.setPauseMenuEnabled(!wanted);
  isHolding = wanted;
}

function renew() {
  if (renewals >= RENEWALS_MAX) return;
  renewals += 1;
  if (view !== -1) attempt(() => Web.destroyView(view));
  view = -1;
  hasDrawn = false;
  attempt(createView);
}

function giveUp(reason) {
  if (reason) console.warn(`[${RESOURCE}] ${reason}. Esc belongs to the menu of the game again`);
  isReady = false;
  close("trouble");
  attempt(updateHold);
  renew();
}

function safe(run) {
  return (...values) => {
    if (!attempt(() => run(...values))) giveUp("The letter failed");
  };
}

function remaining() {
  return restart ? Math.max(0, restart.end - Date.now()) : null;
}

function readScene() {
  const time = scene.time ? { ...scene.time, age: Date.now() - scene.timeAt } : null;
  return { place: scene.place, time, restart: remaining() };
}

function readBody() {
  return { health: LocalPlayer.stateInfo.getHealth(), position: LocalPlayer.getPosition() };
}

function isHurt(now) {
  return Number.isFinite(body.health) && Number.isFinite(now.health) && body.health - now.health >= HURT_MIN;
}

function hasJumped({ position }) {
  if (!body.position || !position) return false;
  return Math.hypot(position.x - body.position.x, position.y - body.position.y, position.z - body.position.z) > JUMP_CM;
}

function open() {
  turn += 1;
  silence = 0;
  isOpen = true;
  isDrawn = false;
  isAsking = false;
  openedAt = Date.now();
  body = readBody();
  if (Web.showView(view) === false || Web.focusView(view) === false) throw new Error("The view is gone");
  pass("open", { turn, entries: state.entries, live: state.live, scene: readScene(), locale: state.locale, texts: state.texts });
  Events.emitServer(`${RESOURCE}:query`, "{}");
}

function isElsewhereBusy() {
  return Game.areControlsLocked() || Chat.isOpen();
}

function isQuiet() {
  return Date.now() - busyAt >= QUIET_MS && Date.now() >= quietUntil;
}

function canOpen() {
  return isHolding && mayHold() && isQuiet() && !isElsewhereBusy() && Date.now() >= downedUntil && !restart?.isOver;
}

function pressEscape(key, phase) {
  if (phase === "up") {
    isEscapeHeld = false;
    return;
  }
  if (isEscapeHeld) return;
  isEscapeHeld = true;
  if (!isOpen && canOpen()) open();
  else if (isOpen && hasSettled()) close("escape");
}

function watchPage() {
  silence += 1;
  if (!isDrawn && silence >= (hasDrawn ? DRAW_TICKS : FIRST_DRAW_TICKS)) return "The letter was not drawn in time";
  return isDrawn && silence >= PULSE_TICKS ? "The letter does not answer any more" : "";
}

function hasSettled() {
  return Date.now() - openedAt >= SETTLE_MS;
}

function watchBody() {
  const now = readBody();
  if (hasSettled() && isHurt(now)) close("hurt");
  else if (hasSettled() && hasJumped(now)) close("moved");
  body = now;
}

function watchRestart() {
  if (!restart || restart.isOver || remaining() > LAST_SECONDS_MS) return;
  restart = { ...restart, isOver: true };
  close("restart");
}

function tick() {
  if (!isHolding && !isOpen) return;
  if (!mayHold()) attempt(updateHold);
  if (!isOpen && isElsewhereBusy()) busyAt = Date.now();
  if (isEscapeHeld || !isQuiet()) isEscapeHeld = Key.isDown(ESCAPE);
  watchRestart();
  if (!isOpen) return;
  const trouble = watchPage();
  if (trouble) giveUp(trouble);
  else watchBody();
}

function openOwnMap() {
  if (!Core.has("map")) return false;
  WorldMap.open({ key: bound.includes(MAP) ? Keybinds.getKey(MAP) : null });
  return true;
}

function openPage(page) {
  const { requested, reason } = Game.openMenuPage(page);
  if (!requested) console.info(`[${RESOURCE}] The game does not open ${page}: ${reason}`);
  return requested;
}

function choosePage(page) {
  if (page === MAP && Core.has("map")) {
    close("page chosen");
    openOwnMap();
  } else if (openPage(page)) close("page chosen");
  else pass("refused");
}

function chooseWindow(id) {
  close("window chosen");
  quietUntil = Date.now() + WINDOW_WAIT_MS;
  Events.emitServer(`${RESOURCE}:open`, JSON.stringify({ id }));
}

function choose(choice) {
  if (!isOpen || !isDrawn) return;
  const entry = state.entries.flat().find(({ id }) => id === choice?.id);
  if (entry?.kind === "page") choosePage(entry.id);
  if (entry?.kind === "window") chooseWindow(entry.id);
}

function ask(answer) {
  isAsking = isOpen && isDrawn && answer?.on === true;
}

function quit() {
  if (isOpen && isAsking) Game.quit();
}

function confirmDrawn(answer) {
  if (!isOpen || answer?.turn !== turn) return;
  isDrawn = true;
  hasDrawn = true;
  silence = 0;
}

function keepAlive() {
  if (isDrawn) silence = 0;
}

function pressHotkey(id) {
  if (!isHolding || isOpen || !HOTKEYS.includes(id)) return;
  if (id === MAP && openOwnMap()) return;
  if (!openPage(id)) Game.notify(String(state.clientTexts?.refused ?? ""));
}

function unbindKeys() {
  for (const id of bound) attempt(() => Keybinds.undefine(id));
  bound = [];
}

function bindKeys({ keys = {}, clientTexts = {} }) {
  const wanted = HOTKEYS.filter((id) => keys[id]);
  for (const id of bound.filter((old) => !wanted.includes(old))) attempt(() => Keybinds.undefine(id));
  bound = wanted.filter((id) =>
    attempt(() => Keybinds.define(id, { label: String(clientTexts[id]), category: String(clientTexts.category), key: keys[id] })),
  );
}

function lockPages(pages) {
  for (const page of locks.filter((old) => !pages.includes(old))) attempt(() => Game.setMenuPageEnabled(page, true));
  locks = pages.filter((page) => attempt(() => Game.setMenuPageEnabled(page, false)));
}

function takeState(data) {
  close("new state");
  state = { ...data, entries: Array.isArray(data?.entries) ? data.entries : [] };
  lockPages(Array.isArray(data?.lockedPages) ? data.lockedPages : []);
  bindKeys(state);
  updateHold();
}

function takeLetter({ entries, live }) {
  if (!state || !Array.isArray(entries)) return;
  state = { ...state, entries, live };
  pass("letter", { entries, live });
}

function loseState() {
  close("no character");
  state = null;
  downedUntil = 0;
  updateHold();
}

function takeScene(part) {
  if (typeof part?.place === "string") scene = { ...scene, place: part.place };
  if (part?.time) scene = { ...scene, time: part.time, timeAt: Date.now() };
}

function takeTime(time) {
  takeScene({ time });
}

function takeRestart(data) {
  restart = data?.remaining >= 0 ? { end: Date.now() + data.remaining, isOver: false } : null;
  pass("scene", readScene());
}

function takeCondition(data) {
  const isDowned = data?.kind === "downed";
  downedUntil = isDowned ? Date.now() + (Number(data.remaining) || 0) + DOWNED_GRACE_MS : 0;
  if (isDowned) close("downed");
}

function takeDuel(data) {
  const next = String(data?.state ?? "idle");
  if (next !== duel && ALARMING.includes(next)) close("duel");
  duel = next;
}

function takeHit(...hit) {
  const isVictim = hit[4] === true;
  if (isVictim) close("hit");
}

function createView() {
  view = Web.createView(PAGE, { visible: false, zIndex: Z_INDEX });
  Web.on(view, "ready", safe(() => {
    isReady = true;
    updateHold();
  }));
  Web.on(view, "drawn", safe(confirmDrawn));
  Web.on(view, "pulse", safe(keepAlive));
  Web.on(view, "close", safe(() => close("page")));
  Web.on(view, "choose", safe(choose));
  Web.on(view, "ask", safe(ask));
  Web.on(view, "quit", safe(quit));
}

function bindEscape() {
  Key.bind(ESCAPE, "both", safe(pressEscape));
  hasEscape = true;
}

Events.on("rw-pause:state", safe(takeState));
Events.on("rw-pause:letter", safe(takeLetter));
Events.on("rw-pause:off", safe(loseState));
Events.on("rw-hud:state", safe(takeScene));
Events.on("rw-hud:part", safe(takeScene));
Events.on("rw-hud:time", safe(takeTime));
Events.on("rw-hud:restart", safe(takeRestart));
Events.on("rw-combat:condition", safe(takeCondition));
Events.on("rw-duel:state", safe(takeDuel));
Events.on("rw-travel:depart", safe(() => close("travel")));
Events.on("rw-arrival:hat", safe(() => close("hat")));
Events.on("localDowned", safe(() => close("downed")));
Events.on("spellHit", safe(takeHit));
Events.on("fieldGuideClosed", safe(() => {
  busyAt = Date.now();
}));
Events.on("keybindPressed", safe(pressHotkey));
Events.on("resourceStop", (name) => {
  if (name && name !== RESOURCE) return;
  attempt(loseState);
  unbindKeys();
});

attempt(() => Game.setF9MenuEnabled(true));
attempt(bindEscape);
attempt(createView);
setInterval(safe(tick), TICK_MS);
Events.emit("rw-duel:query", {});
Events.emitServer("rw-pause:ready", "{}");
