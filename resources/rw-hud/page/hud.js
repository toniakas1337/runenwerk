// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const TIER_KEYS = ["whisper", "normal", "shout"];
const MINUTES_PER_DAY = 1440;
const DEGREES_PER_MINUTE = 360 / MINUTES_PER_DAY;
const CLOCK_INTERVAL_MS = 1000;
const LONG_PLACE = 24;
const LAST_SECONDS = 10;
const FADE_MS = 180;
const BEAM_MS = 700;
const CHIME_MS = 1400;
const PULSE_MS = 700;
const TICK_MS = 380;
const FLIP_MS = 800;
const ANNOUNCE_MS = 2000;
const SAME_ANNOUNCEMENT_MS = 3000;
const INTRO_MS = 1600;
const NEEDS = ["hunger", "thirst"];
const NEED_FLAGS = { hunger: "hungry", thirst: "thirsty" };
const NEED_FULL = 100;
const SWELL_MS = 720;
const NOTICE_MS = 700;

let state = {};
let display = {};
let timeAt = 0;
let restartAt = 0;
let minutes = -1;
let angle = 0;
let lastRemaining = -1;

function twoDigits(number) {
  return String(number).padStart(2, "0");
}

function readMinutes() {
  const time = state.time;
  if (!time) return -1;
  const passed = ((Date.now() - timeAt) / 1000) * (Number(time.scale) || 0);
  return Math.floor(time.hour * 60 + time.minute + passed) % MINUTES_PER_DAY;
}

function turnOrbit(now) {
  const half = MINUTES_PER_DAY / 2;
  const step = minutes < 0 ? now - half : ((now - minutes + MINUTES_PER_DAY + half) % MINUTES_PER_DAY) - half;
  angle += step * DEGREES_PER_MINUTE;
  const height = Math.cos((angle * Math.PI) / 180);
  byId("orbit").style.transform = `rotate(${angle}deg)`;
  byId("day").style.opacity = Math.min(1, Math.max(0, (height + 0.1) / 0.45)).toFixed(2);
  byId("twilight").style.opacity = Math.max(0, 1 - Math.abs(height) / 0.4).toFixed(2);
}

function drawTime() {
  const now = readMinutes();
  if (now < 0 || now === minutes) return;
  const isNewHour = minutes >= 0 && Math.floor(now / 60) !== Math.floor(minutes / 60);
  turnOrbit(now);
  minutes = now;
  putText("clock", `${twoDigits(Math.floor(now / 60))}:${twoDigits(now % 60)}`);
  if (isNewHour) replay(byId("chime"), "chiming", CHIME_MS);
}

function writePlace() {
  const line = byId("place");
  const text = state.place || "";
  line.classList.remove("faded");
  line.classList.toggle("long", text.length > LONG_PLACE);
  writeLine(line, text);
  replay(byId("place-line"), "extending", BEAM_MS);
}

function drawPlace(before) {
  if (state.place === before.place) return;
  if (!before.place) {
    writePlace();
    return;
  }
  byId("place").classList.add("faded");
  setTimeout(writePlace, FADE_MS);
}

function drawCharacter(before) {
  const character = byId("character");
  putText("name", state.name || "");
  putText("house-name", state.houseName || "");
  character.classList.toggle("no-house", !state.house);
  character.classList.toggle("no-account", state.balance == null);
  byId("balance").hidden = state.balance == null;
  if (state.house === before.house) return;
  byId("house").replaceChildren(...(state.house ? [buildCrest(state.house)] : []));
  if (state.house) document.body.dataset.house = state.house;
  else delete document.body.dataset.house;
}

function drawEntry(before, kind) {
  if (state[kind] === before[kind]) return;
  const now = Number(state[kind] || 0);
  const earlier = Number(before[kind] || 0);
  countBetween(byId(`${kind}-amount`), earlier, now);
  if (before[kind] != null && state[kind] != null && now !== earlier) showChange(kind, now - earlier);
}

function describeNeeds(needs) {
  if (needs.hungry && needs.thirsty) return t("needs.both");
  if (needs.hungry) return t("needs.hungry");
  return needs.thirsty ? t("needs.thirsty") : "";
}

function drawVessel(kind, needs, earlier) {
  const vessel = byId(`vessel-${kind}`);
  setVars(vessel, { share: Math.min(1, Math.max(0, needs[kind] / NEED_FULL)).toFixed(2) });
  vessel.classList.toggle("low", needs[NEED_FLAGS[kind]] === true);
  if (!earlier || needs[kind] <= earlier[kind]) return;
  replay(vessel, "filling", SWELL_MS);
  replay(byId(`spray-${kind}`), "spraying", FLASH_MS);
}

function drawNeeds(before) {
  const needs = state.needs || null;
  const line = byId("needs-line");
  const text = needs ? describeNeeds(needs) : "";
  byId("character").classList.toggle("has-needs", Boolean(needs));
  byId("needs").toggleAttribute("hidden", !needs);
  line.hidden = !text;
  if (!needs) return;
  byId("needs").classList.toggle("fed", needs.state === "fed");
  for (const kind of NEEDS) drawVessel(kind, needs, before.needs);
  if (text && line.textContent !== text) replay(line, "noticed", NOTICE_MS);
  putText("needs-line", text);
}

function reachText(meters, keyLabel) {
  if (meters && keyLabel) return t("reach.both", { meters, key: keyLabel });
  if (meters) return t("reach.range", { meters });
  return keyLabel ? t("reach.key", { key: keyLabel }) : "";
}

function drawVoice(before) {
  const tier = TIER_KEYS[state.tier] ? state.tier : 1;
  const bar = byId("voice");
  const hasMicrophone = state.microphone !== false;
  if (bar.dataset.tier !== String(tier)) bar.dataset.tier = String(tier);
  bar.classList.toggle("talking", state.talking === true && hasMicrophone);
  bar.classList.toggle("no-microphone", !hasMicrophone);
  putText("tier", hasMicrophone ? t(`tier.${TIER_KEYS[tier]}`) : t("noMicrophone"));
  putText("range", reachText(state.tiers?.[tier], state.keyLabel));
  if (before.tier === undefined || state.tier === before.tier) return;
  replay(byId("pulse"), "pulsing", PULSE_MS);
  replay(byId("tier"), "changing", PULSE_MS);
}

function shows(part) {
  return display.on !== false && display[part] !== false;
}

function drawParts() {
  byId("time").hidden = !shows("location");
  byId("place-line").hidden = !shows("location") || !state.place;
  byId("location").hidden = !shows("location") && !restartAt;
  byId("character").hidden = !shows("character");
  byId("voice").hidden = !shows("voice");
}

function fillSand(share) {
  byId("sand-top").style.transform = `scale(${Math.sqrt(share)})`;
  byId("sand-bottom").style.transform = `scaleY(${1 - share})`;
}

function drawSand(remaining) {
  const seconds = remaining % 60;
  fillSand(seconds / 60);
  if (seconds || !remaining) return;
  replay(byId("hourglass"), "flipping", FLIP_MS);
  setTimeout(() => fillSand(1), FLIP_MS);
}

function drawRestart() {
  byId("restart").hidden = !restartAt;
  if (!restartAt) return;
  const remaining = Math.max(0, Math.ceil((restartAt - Date.now()) / 1000));
  if (remaining === lastRemaining) return;
  lastRemaining = remaining;
  putText("remaining", `${Math.floor(remaining / 60)}:${twoDigits(remaining % 60)}`);
  drawSand(remaining);
  if (remaining <= LAST_SECONDS) replay(byId("remaining"), "ticking", TICK_MS);
}

function render(before) {
  drawTime();
  drawPlace(before);
  drawCharacter(before);
  drawEntry(before, "cash");
  drawEntry(before, "balance");
  drawNeeds(before);
  drawVoice(before);
  drawParts();
}

function merge(part) {
  const before = state;
  if (part.time) timeAt = Date.now();
  state = { ...state, ...part };
  render(before);
}

fromGame("rw-hud:state", (data) => {
  setTexts(data.locale, data.texts);
  fillEntry("cash", "cash");
  fillEntry("balance", "balance");
  state = {};
  minutes = -1;
  angle = 0;
  merge(data);
  replay(document.body, "intro", INTRO_MS);
});
fromGame("rw-hud:part", merge);
fromGame("rw-hud:speech", merge);
fromGame("rw-hud:restart", (data) => {
  const end = data.remaining >= 0 ? Date.now() + data.remaining : 0;
  const isNewAnnouncement = end > 0 && Math.abs(end - restartAt) > SAME_ANNOUNCEMENT_MS;
  restartAt = end;
  lastRemaining = -1;
  putText("reason", data.reason || "");
  drawRestart();
  drawParts();
  if (isNewAnnouncement) replay(byId("restart"), "announced", ANNOUNCE_MS);
});
fromGame("rw-hud:display", (data) => {
  display = data;
  drawParts();
});

setInterval(() => {
  drawTime();
  drawRestart();
}, CLOCK_INTERVAL_MS);
