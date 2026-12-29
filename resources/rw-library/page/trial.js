// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const TRIAL_RIM = 232;
const GRIP_RADIUS = 168;
const AIM_RADIUS = 62;
const JAW_RADIUS = 205;
const STONE_RADIUS = 148;
const STONE_AMOUNT = 6;
const GLOW_PART = 0.7;
const NOTE_MS = 1500;
const HOLD_SLACK_MS = 40;
const RESULT_RUNES = { passed: 7, failed: 3, left: 10 };

let sittingView = null;
let beat = null;
let beatStart = 0;
let holdStart = 0;
let frameId = 0;
let trialTimers = [];
let touched = [];

function trialSvg() {
  return document.querySelector("#trial > svg");
}

function hintParts(key, values) {
  const [before, after] = t(key).split("{key}");
  if (after === undefined) return [t(key, values)];
  return [build("span", "", before.trim()), build("kbd", "", t("trial.space")), build("span", "", after.trim())];
}

function say(titleKey, hintKey) {
  byId("trial-title").textContent = titleKey ? t(titleKey) : "";
  byId("trial-hint").replaceChildren(...(hintKey ? hintParts(hintKey) : []));
}

function drawSoul(rune, scale = 4.6) {
  const place = shape("g", { transform: `translate(${-8 * scale} ${-11 * scale}) scale(${scale})` }, [shape("path", { d: RUNES[rune] })]);
  return shape("g", { class: "soul" }, [place]);
}

function drawTrial(...inner) {
  trialSvg().replaceChildren(rim(TRIAL_RIM), shape("g", { class: "moving" }, [runeWreath(196, 20, 0.6)]), ...inner);
}

function stopTrial() {
  cancelAnimationFrame(frameId);
  for (const timer of trialTimers) window.clearTimeout(timer);
  trialTimers = [];
  beat = null;
  holdStart = 0;
  touched = [];
  byId("trial").classList.remove("holding");
  byId("trial").removeAttribute("data-kind");
  byId("stones").replaceChildren();
}

function later(run, ms) {
  trialTimers = [...trialTimers, window.setTimeout(run, ms)];
}

function calmDown() {
  say("", "");
  byId("trial-hint").textContent = t("trial.calm");
  drawTrial(drawSoul(seedOf(sittingView.id) % RUNES.length));
}

function give(value) {
  const { index } = beat;
  stopTrial();
  if (inGame) toGame("answer", { index, value });
  else judgePreview(index, value);
}

function paintGrip() {
  const held = holdStart ? performance.now() - holdStart : 0;
  trialSvg().querySelector(".grip").style.strokeDashoffset = String(1 - Math.min(1, held / beat.holdMs));
  if (held >= beat.holdMs + HOLD_SLACK_MS) give(Math.round(held));
  else frameId = requestAnimationFrame(paintGrip);
}

function startResist() {
  say("trial.resist", "trial.resistHint");
  drawTrial(
    shape("circle", { class: "track", r: GRIP_RADIUS }),
    shape("circle", { class: "grip", r: GRIP_RADIUS, pathLength: 1, transform: "rotate(-90)" }),
    drawSoul(seedOf(sittingView.id) % RUNES.length),
  );
  paintGrip();
}

function paintJaw() {
  const elapsed = performance.now() - beatStart;
  const radius = JAW_RADIUS - ((JAW_RADIUS - AIM_RADIUS) * elapsed) / beat.at;
  trialSvg().querySelector(".jaw").setAttribute("r", String(Math.max(4, radius)));
  frameId = requestAnimationFrame(paintJaw);
}

function startSnap() {
  say("trial.snap", "trial.snapHint");
  drawTrial(
    shape("circle", { class: "aim", r: AIM_RADIUS }),
    shape("circle", { class: "jaw", r: JAW_RADIUS }),
    drawSoul(seedOf(sittingView.id) % RUNES.length, 3),
  );
  paintJaw();
}

function touchStone(stone, rune) {
  stone.classList.add("glowing");
  window.setTimeout(() => stone.classList.remove("glowing"), 240);
  touched = [...touched, rune];
  if (touched.length === beat.runes.length) give(touched);
}

function buildStone(rune) {
  const [x, y] = polar((360 / STONE_AMOUNT) * rune, STONE_RADIUS);
  const stone = build("button", "stone");
  stone.type = "button";
  stone.disabled = true;
  stone.setAttribute("aria-label", String(rune + 1));
  stone.append(shape("svg", { viewBox: "0 0 16 22" }, [shape("path", { d: RUNES[rune * 2] })]));
  stone.addEventListener("click", () => touchStone(stone, rune));
  return setVars(stone, { x, y });
}

function startWhisper() {
  say("trial.whisper", "trial.whisperListen");
  drawTrial();
  const stones = Array.from({ length: STONE_AMOUNT }, (_, rune) => buildStone(rune));
  byId("stones").replaceChildren(...stones);
  beat.runes.forEach((rune, index) => {
    later(() => stones[rune].classList.add("glowing"), index * beat.showMs);
    later(() => stones[rune].classList.remove("glowing"), (index + GLOW_PART) * beat.showMs);
  });
  later(() => {
    say("trial.whisper", "trial.whisperHint");
    for (const stone of stones) stone.disabled = false;
  }, beat.runes.length * beat.showMs);
}

const BEAT_STARTS = { resist: startResist, snap: startSnap, whisper: startWhisper };

function startBeat(data) {
  if (!sittingView || !BEAT_STARTS[data.kind]) return;
  stopTrial();
  beat = data;
  beatStart = performance.now();
  byId("trial").dataset.kind = data.kind;
  byId("trial-note").textContent = "";
  BEAT_STARTS[data.kind]();
}

function writeOn(amount) {
  document.querySelectorAll("#passage span").forEach((piece, index) => piece.classList.toggle("written", index < amount));
}

function takeVerdict({ index, hasPassed, misses, maxMisses }) {
  if (!sittingView) return;
  stopTrial();
  calmDown();
  byId("trial-note").textContent = t(hasPassed ? "trial.held" : "trial.slipped");
  if (hasPassed) {
    sparkBurst(...centerOf(byId("trial")), { count: 26, force: 1.6 });
    writeOn(index + 2);
  } else restart(byId("tome"), "slipping");
  if (misses === maxMisses && misses > 0) later(() => { byId("trial-note").textContent = t("trial.lastChance"); }, NOTE_MS);
}

function splitPassage(text, amount) {
  const words = text.split(" ");
  const size = Math.ceil(words.length / amount);
  return Array.from({ length: amount }, (_, index) => words.slice(index * size, (index + 1) * size).join(" ")).filter(Boolean);
}

function showSitting(view) {
  sittingView = view;
  byId("sitting-night").textContent = t("trial.night", { night: view.sittings + 1, needed: view.needed });
  byId("sitting-title").textContent = view.title;
  byId("passage").replaceChildren(...splitPassage(view.text, view.beats + 1).flatMap((piece) => [build("span", "", piece), " "]));
  byId("trial-note").textContent = "";
  stopTrial();
  calmDown();
  window.setTimeout(() => writeOn(1), 500);
}

function showOutcome({ outcome, text, isDone }) {
  if (!sittingView) return;
  stopTrial();
  sittingView = null;
  const box = byId("outcome");
  box.dataset.outcome = outcome;
  drawSigil(byId("outcome-sigil"), RESULT_RUNES[outcome] ?? 0);
  byId("outcome-title").textContent = t(isDone ? "trial.done" : `trial.${outcome}`);
  byId("outcome-text").textContent = text;
  document.querySelector('.leaf-right[data-for="sitting"]').hidden = true;
  box.hidden = false;
  if (outcome === "failed") restart(byId("tome"), "slamming");
  if (outcome === "passed") sparkBurst(...centerOf(box), { count: isDone ? 90 : 40, force: isDone ? 3.2 : 2.2 });
}

function leaveTrial() {
  sittingView = null;
  stopTrial();
  byId("tome").classList.remove("slipping", "slamming");
}

function press() {
  if (beat?.kind === "snap") return give(Math.round(performance.now() - beatStart));
  if (beat?.kind !== "resist" || holdStart) return undefined;
  holdStart = performance.now();
  byId("trial").classList.add("holding");
  return undefined;
}

function letGo() {
  holdStart = 0;
  byId("trial").classList.remove("holding");
}

byId("trial").addEventListener("pointerdown", press);
window.addEventListener("pointerup", letGo);
window.addEventListener("blur", letGo);
window.addEventListener("keydown", (event) => {
  if (event.code !== "Space" || !sittingView) return;
  event.preventDefault();
  if (!event.repeat) press();
});
window.addEventListener("keyup", (event) => {
  if (event.code === "Space") letGo();
});
