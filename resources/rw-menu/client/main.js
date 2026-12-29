// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const Input = Core.service("input", ["lock", "release"]);

const PAGE = "fw://resources/rw-menu/page/index.html";
const Z_INDEX = 145;
const PARTS = ["on", "location", "character", "voice", "spells", "health", "hints", "map"];
const ACTIONS = {
  "main-menu": showMenu,
  emotes: showEmotes,
  hud: () => Events.emit("rw-hud:set", { on: !hud.on }),
  voice: () => Events.emit("rw-hud:voice", {}),
  "stop-emote": stopEmote,
  wand: toggleWand,
  gait: toggleGait,
  "curfew-catch": () => Events.emit("rw-curfew:act", { action: "catch" }),
  "pranks-catch": () => Events.emit("rw-pranks:act", { action: "catch" }),
};
const SLOW = ["walk", "slowwalk"];
const FAST = ["jog", "sprint", "fastwalk"];
const LUMOS = /\/Spells\/Lumos\//i;
const NOX_WAIT_MS = 600;
const NOX_WINDOW_MS = 1500;
const DUEL = {
  "duel-challenge": { during: "idle", act: "challenge" },
  "duel-accept": { during: "challenged", act: "accept" },
  "duel-decline": { during: "challenged", act: "decline" },
  "duel-withdraw": { during: "challenging", act: "withdraw" },
  "duel-forfeit": { during: "duel", act: "forfeit" },
};
const DUEL_STATES = ["idle", "challenged", "challenging", "duel"];
const OPPONENT_MAX = 48;
const SLOT = /\{(\w+)\}/g;

let view = -1;
let isReady = false;
let isGreeted = false;
let hasPassedTexts = false;
let shown = "";
let isLocked = false;
let state = null;
let data = null;
let emotes = null;
let texts = {};
let hud = { ...Object.fromEntries(PARTS.map((part) => [part, true])), tier: 1, tiers: [], missing: [] };
let duel = { state: "idle", opponent: "" };
let curfew = { canCatch: false };
let pranks = { canCatch: false };
let bound = [];
let isWandAway = false;
let isLumosOn = false;
let noxAt = 0;
let noxTimer = null;
let isWalking = true;

function text(key, values = {}) {
  return String(texts[key] ?? key).replace(SLOT, (slot, name) => (values[name] === undefined ? slot : String(values[name])));
}

function lockControls(wanted) {
  if (wanted === isLocked || !Core.has("input")) return;
  if (wanted) Input.lock("rw-menu", "main-menu");
  else Input.release("rw-menu", "main-menu");
  isLocked = wanted;
}

function pass(name, content) {
  if (isReady) Web.emit(view, name, content);
}

function keyLabel(key) {
  return key ? Key.getLabel(key) : "";
}

function labelOf(name) {
  try {
    return Key.getLabel(name);
  } catch (_) {
    return name;
  }
}

function stowWand() {
  clearTimeout(noxTimer);
  noxTimer = null;
  if (!isWandAway) return;
  LocalPlayer.setCastingEnabled(false);
  LocalPlayer.setAimEnabled(false);
  LocalPlayer.wand.unequip();
}

function putWandAway() {
  isWandAway = true;
  Game.notify(text("wand.away"));
  if (!isLumosOn) {
    stowWand();
    return;
  }
  noxAt = Date.now();
  Spells.castRecord("Nox");
  noxTimer = setTimeout(stowWand, NOX_WAIT_MS);
}

function drawWand() {
  isWandAway = false;
  stowWand();
  LocalPlayer.setCastingEnabled(true);
  LocalPlayer.setAimEnabled(true);
  if (!LocalPlayer.isCastingEnabled()) return;
  LocalPlayer.wand.equip();
  Game.notify(text("wand.drawn"));
}

function toggleWand() {
  if (isWandAway) drawWand();
  else if (LocalPlayer.isCastingEnabled()) putWandAway();
  else Game.notify(text("wand.blocked"));
}

function noteLumos(path) {
  if (LUMOS.test(path) && Date.now() - noxAt > NOX_WINDOW_MS) isLumosOn = true;
}

function clearLumos(path) {
  if (!LUMOS.test(path)) return;
  isLumosOn = false;
  if (noxTimer) stowWand();
}

function toggleGait() {
  const now = LocalPlayer.gait.get();
  isWalking = FAST.includes(now) || (!SLOW.includes(now) && !isWalking);
  if (LocalPlayer.gait.set(isWalking ? "walk" : "jog")) Game.notify(text(isWalking ? "gait.walk" : "gait.jog"));
}

function relabel(entry) {
  return entry.action === "wand" && isWandAway ? { ...entry, name: text("wand.draw") } : entry;
}

function openView(name) {
  shown = name;
  Web.showView(view);
  Web.focusView(view);
}

function closeView() {
  if (!shown) return;
  lockControls(false);
  shown = "";
  pass("rw-menu:close", {});
  Web.hideView(view);
}

function fits(entry) {
  if (entry.action === "curfew-catch") return curfew.canCatch;
  if (entry.action === "pranks-catch") return pranks.canCatch;
  const rule = DUEL[entry.action];
  return !rule || rule.during === duel.state;
}

function challengeNotice() {
  if (duel.state !== "challenged") return "";
  return duel.opponent ? text("duel.challengedBy", { name: duel.opponent }) : text("duel.challenged");
}

function passWheel() {
  const entries = state.entries.filter(fits).map(relabel);
  const reply = duel.state === "challenged" ? entries.find((entry) => DUEL[entry.action]) : null;
  pass("rw-menu:wheel", {
    sections: state.sections,
    entries,
    key: keyLabel(state.keys.wheel),
    front: reply?.section ?? "",
    notice: challengeNotice(),
  });
}

function showWheel() {
  if (!state || shown || !isReady) return;
  Events.emit("rw-duel:query", {});
  Events.emit("rw-curfew:query", {});
  Events.emit("rw-pranks:query", {});
  openView("wheel");
  passWheel();
}

function takeDuel(next) {
  const duelState = DUEL_STATES.includes(next?.state) ? next.state : "idle";
  const opponent = String(next?.opponent ?? "").slice(0, OPPONENT_MAX);
  const isNew = duelState !== duel.state || opponent !== duel.opponent;
  duel = { state: duelState, opponent };
  if (duelState === "duel" && isWandAway) toggleWand();
  if (isNew && shown === "wheel") passWheel();
}

function takeCurfew(next) {
  const canCatch = next?.canCatch === true;
  const isNew = canCatch !== curfew.canCatch;
  curfew = { canCatch };
  if (isNew && shown === "wheel") passWheel();
}

function takePranks(next) {
  const canCatch = next?.canCatch === true;
  const isNew = canCatch !== pranks.canCatch;
  pranks = { canCatch };
  if (isNew && shown === "wheel") passWheel();
}

function releaseWheel() {
  if (shown === "wheel") pass("rw-menu:release", {});
}

function passTexts() {
  if (!state || !isReady || hasPassedTexts) return;
  hasPassedTexts = true;
  Web.emit(view, "rw-menu:texts", { locale: state.locale, texts: state.texts });
}

function passData() {
  if (data) pass("rw-menu:data", { ...data, keys: data.keys.map(([name, purpose]) => [labelOf(name), purpose]) });
}

function passMenu() {
  pass("rw-menu:menu", {
    key: keyLabel(state.keys.menu),
    shortcuts: state.shortcuts.map(({ id, name, key, action }) => ({ id, name, key: keyLabel(action === "emotes" ? state.keys.emotes : key) })),
  });
  pass("rw-menu:hud", hud);
  passData();
}

function showMenu() {
  if (!state || shown || !isReady) return;
  openView("menu");
  lockControls(true);
  passMenu();
  Events.emit("rw-hud:query");
  Events.emitServer("rw-menu:query", "{}");
}

function passEmotes() {
  if (emotes) pass("rw-menu:emotes", emotes);
}

function showEmotes() {
  if (!state?.hasEmotes || shown || !isReady) return;
  openView("emotes");
  lockControls(true);
  pass("rw-menu:emotes-open", { key: keyLabel(state.keys.emotes) });
  passEmotes();
  Events.emitServer("rw-menu:emotes-query", "{}");
}

function playEmote(choice) {
  if (shown !== "emotes" || !choice?.name) return;
  closeView();
  Events.emitServer("rw-menu:emote-play", JSON.stringify({ name: String(choice.name) }));
}

function toggleFavorite(choice) {
  if (shown === "emotes" && choice?.name) Events.emitServer("rw-menu:emote-favorite", JSON.stringify({ name: String(choice.name) }));
}

function endEmote() {
  if (shown !== "emotes") return;
  closeView();
  stopEmote();
}

function stopEmote() {
  Events.emitServer("rw-menu:stop-emote", "{}");
}

function run(id) {
  const entry = [...state.entries, ...state.shortcuts].find((row) => row.id === id);
  if (!entry || !fits(entry)) return;
  if (entry.command) Chat.send(entry.command);
  else if (DUEL[entry.action]) Events.emit("rw-duel:act", { action: DUEL[entry.action].act });
  else ACTIONS[entry.action]?.();
}

function choose(choice) {
  if (!shown || !state) return;
  closeView();
  run(String(choice?.id ?? ""));
}

function setHud(choice) {
  if (shown !== "menu" || !PARTS.includes(choice?.part) || typeof choice.value !== "boolean") return;
  Events.emit("rw-hud:set", { [choice.part]: choice.value });
}

function setVoice(choice) {
  if (shown === "menu" && Number.isInteger(choice?.tier)) Events.emit("rw-hud:voice", { tier: choice.tier });
}

function unbind() {
  for (const key of bound) {
    Key.unbind(key);
    Game.setKeySwallowed(key, false);
  }
  bound = [];
}

function bind({ wheel, menu, emotes: emoteKey, stopEmote: stopKey }) {
  const next = [wheel, menu, emoteKey, stopKey].filter(Boolean);
  if (next.join() === bound.join()) return;
  unbind();
  if (wheel) Key.bind(wheel, "both", (key, phase) => (phase === "down" ? showWheel() : releaseWheel()));
  if (menu) Key.bind(menu, () => showMenu());
  if (emoteKey) Key.bind(emoteKey, () => showEmotes());
  if (stopKey) Key.bind(stopKey, stopEmote);
  for (const key of [wheel, menu, emoteKey].filter(Boolean)) Game.setKeySwallowed(key, true);
  bound = next;
}

function take(next) {
  state = next;
  texts = state.clientTexts ?? {};
  bind(state.keys);
  passTexts();
  if (isGreeted || !state.keys.wheel || !state.keys.menu) return;
  isGreeted = true;
  Game.notify(text("greeting", { wheel: keyLabel(state.keys.wheel), menu: keyLabel(state.keys.menu) }));
}

function lose() {
  closeView();
  unbind();
  if (isWandAway) toggleWand();
  state = null;
  data = null;
  emotes = null;
}

view = Web.createView(PAGE, { visible: false, zIndex: Z_INDEX });
Web.on(view, "ready", () => {
  isReady = true;
  passTexts();
});
Web.on(view, "close", closeView);
Web.on(view, "choice", choose);
Web.on(view, "hud", setHud);
Web.on(view, "voice", setVoice);
Web.on(view, "emote-play", playEmote);
Web.on(view, "emote-favorite", toggleFavorite);
Web.on(view, "emote-stop", endEmote);

Events.on("rw-menu:state", take);
Events.on("rw-menu:data", (next) => {
  data = next;
  if (shown === "menu") passData();
});
Events.on("rw-menu:emotes", (next) => {
  emotes = next;
  if (shown === "emotes") passEmotes();
});
Events.on("rw-menu:off", lose);
Events.on("rw-hud:settings", (next) => {
  hud = next;
  if (shown === "menu") pass("rw-menu:hud", hud);
});
Events.on("rw-duel:state", takeDuel);
Events.on("rw-curfew:state", takeCurfew);
Events.on("rw-pranks:state", takePranks);
Events.on("localSpellCast", noteLumos);
Events.on("localSpellStopped", clearLumos);
Events.on("resourceStop", (name) => {
  if (!name || name === "rw-menu") lose();
});

LocalPlayer.gait.setWalkDefault(true);
Events.emit("rw-hud:query");
Events.emit("rw-duel:query", {});
Events.emit("rw-curfew:query", {});
Events.emit("rw-pranks:query", {});
Events.emitServer("rw-menu:ready", "{}");
