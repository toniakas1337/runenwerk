// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const PAGE = "fw://resources/rw-hud/page/index.html";
const TIERS = 3;
const TIER_KEYS = ["whisper", "normal", "shout"];
const STORE = "display";
const PARTS = ["on", "location", "character", "voice", "spells", "health", "hints", "map"];
const VOICE_INTERVAL_MS = 4000;
const RING = "rw-hud:range";
const RING_MS = 4000;
const RING_THICKNESS = 12;
const RING_COLOR = { r: 0.45, g: 1.1, b: 2.2, a: 0.9 };
const CM_PER_METER = 100;
const HOLD_KEY = "alt";
const TURN_PAUSE_MS = 120;
const LOADOUTS = 4;

let view = -1;
let isReady = false;
let state = null;
let hidden = [];
let boundKey = "";
let ringTimer = null;
let isLogged = false;
let restart = null;
let lastTurn = 0;
let isReturning = false;
let teamspeak = null;
let isTalking = false;
let display = { ...Object.fromEntries(PARTS.map((part) => [part, true])), ...readParts(readStored()) };

function pass(name, data) {
  if (isReady && view >= 0) Web.emit(view, name, data);
}

function readStored() {
  try {
    return JSON.parse(Game.getStored(STORE) ?? "{}");
  } catch (_) {
    return {};
  }
}

function readParts(choice) {
  return Object.fromEntries(PARTS.filter((part) => typeof choice?.[part] === "boolean").map((part) => [part, choice[part]]));
}

function reportDisplay(tier = Voice.getTier()) {
  pass("rw-hud:display", display);
  Events.emit("rw-hud:settings", { ...display, tier, tiers: state?.tiers ?? [], missing: state?.combat?.missing ?? [] });
}

function applySettings(choice) {
  display = { ...display, ...readParts(choice) };
  Game.setStored(STORE, JSON.stringify(display));
  reportDisplay();
}

function readVoice() {
  if (teamspeak) return { tier: Voice.getTier(), talking: isTalking, microphone: teamspeak.microphone };
  return {
    tier: Voice.getTier(),
    talking: Voice.isTalking(),
    microphone: Voice.isEnabled() && Voice.hasMicrophone(),
  };
}

function reportVoice(part) {
  if (state) pass("rw-hud:speech", { ...readVoice(), ...part });
}

function reportRestart() {
  if (!state) return;
  pass("rw-hud:restart", restart ? { remaining: Math.max(0, restart.end - Date.now()), reason: restart.reason } : {});
}

function removeRing() {
  clearTimeout(ringTimer);
  ringTimer = null;
  Shapes.destroy(RING);
}

function showRing(tier) {
  const meters = Number(state.tiers?.[tier]);
  if (!(meters > 0)) return;
  clearTimeout(ringTimer);
  Shapes.create(RING, {
    type: "ring",
    radius: meters * CM_PER_METER,
    thickness: RING_THICKNESS,
    color: RING_COLOR,
    attachTo: "localPlayer",
    ground: true,
  });
  ringTimer = setTimeout(removeRing, RING_MS);
}

function switchTier(tier) {
  Voice.setTier(tier);
  reportVoice({ tier });
  showRing(tier);
  reportDisplay(tier);
  if (!display.on || !display.voice) Game.notify(String(state.clientTexts?.[`tier.${TIER_KEYS[tier]}`] ?? ""));
}

function switchNext() {
  if (state) switchTier((Voice.getTier() + 1) % TIERS);
}

function chooseTier(choice) {
  if (!state) return;
  const isTier = Number.isInteger(choice?.tier) && choice.tier >= 0 && choice.tier < TIERS;
  switchTier(isTier ? choice.tier : (Voice.getTier() + 1) % TIERS);
}

function turn(step) {
  if (!state || Date.now() - lastTurn < TURN_PAUSE_MS) return;
  lastTurn = Date.now();
  const tier = Math.min(TIERS - 1, Math.max(0, Voice.getTier() + step));
  if (tier !== Voice.getTier()) switchTier(tier);
}

function turnWithKey(step) {
  if (Key.isDown(HOLD_KEY)) turn(step);
}

function keepLoadout(loadout, before) {
  if (isReturning) {
    isReturning = false;
    return;
  }
  if (!state || !Key.isDown(HOLD_KEY)) return;
  isReturning = Spells.setCurrentLoadout(before);
  const step = (loadout - before + LOADOUTS) % LOADOUTS === 1 ? -1 : 1;
  setTimeout(() => turn(step), TURN_PAUSE_MS / 2);
}

function bindKey(key) {
  if (key === boundKey) return;
  unbindKey();
  Key.bind(key, switchNext);
  boundKey = key;
}

function unbindKey() {
  if (boundKey) Key.unbind(boundKey);
  boundKey = "";
}

function hideGroups(patterns) {
  const groups = Hud.groups().map(String);
  const hits = groups.filter((group) => patterns.some((word) => group.toLowerCase().includes(word)));
  for (const group of hits) Hud.hideGroup(group);
  if (!isLogged) {
    isLogged = true;
    console.info(`[rw-hud] Groups in the game's HUD: ${groups.join(", ")}. Hidden: ${hits.join(", ") || "none"}.`);
  }
  return hits;
}

function showGroups() {
  for (const group of hidden) Hud.showGroup(group);
  hidden = [];
}

function show(data) {
  showGroups();
  state = data;
  hidden = hideGroups(data.hide ?? []);
  bindKey(data.key);
  pass("rw-hud:state", { ...data, keyLabel: Key.getLabel(data.key), ...readVoice() });
  reportRestart();
  reportDisplay();
  Web.showView(view);
}

function hide() {
  state = null;
  removeRing();
  showGroups();
  if (view >= 0) Web.hideView(view);
}

function cleanUp() {
  hide();
  unbindKey();
  Key.unbind("wheelup");
  Key.unbind("wheeldown");
}

view = Web.createView(PAGE, { visible: false });
Web.on(view, "ready", () => {
  isReady = true;
  if (state) show(state);
});
Web.on(view, "drawn", (answer) => Events.emitLocal("rw-hud:drawn", answer));

Events.on("rw-hud:state", show);
Events.onLocal("rw-hud:combat", (data) => pass("rw-hud:combat", data));
Events.on("rw-hud:part", (part) => {
  if (!state) return;
  state = { ...state, ...part };
  pass("rw-hud:part", part);
});
Events.on("rw-hud:time", (time) => {
  if (state) pass("rw-hud:part", { time });
});
Events.on("rw-hud:off", hide);
Events.on("rw-hud:restart", (data) => {
  restart = data?.remaining >= 0 ? { end: Date.now() + data.remaining, reason: String(data.reason ?? "") } : null;
  reportRestart();
});
Events.on("rw-hud:set", applySettings);
Events.on("rw-hud:voice", chooseTier);
Events.on("rw-hud:query", () => reportDisplay());
Events.on("spellLoadoutChanged", keepLoadout);
Events.on("voiceStart", () => reportVoice(teamspeak ? {} : { talking: true }));
Events.on("voiceStop", () => reportVoice(teamspeak ? {} : { talking: false }));
Events.on("rune-voice:status", (status) => {
  teamspeak = status?.phase === "ready" ? status : null;
  if (!teamspeak) isTalking = false;
  reportVoice({});
});
Events.on("rune-voice:talking", (talking) => {
  isTalking = talking === true;
  reportVoice({});
});
Events.on("resourceStop", (name) => {
  if (!name || name === "rw-hud") cleanUp();
});

Key.bind("wheelup", () => turnWithKey(1));
Key.bind("wheeldown", () => turnWithKey(-1));
setInterval(() => reportVoice({}), VOICE_INTERVAL_MS);
Events.emit("rune-voice:query");
