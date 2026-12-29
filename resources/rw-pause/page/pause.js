// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const PULSE_MS = 500;
const ESCAPE_ARM_MS = 700;
const LEAVE_GUARD_MS = 400;
const FONT_WAIT_MS = 2000;
const STEPS = { ArrowUp: -1, ArrowDown: 1, KeyW: -1, KeyS: 1 };
const CONFIRM = new Set(["Enter", "NumpadEnter", "Space"]);
const IMAGES = ["letter", "envelope", "slip", "note", "seal", "quill", "logo", ...Object.keys(MOTIFS).map((name) => `wash-${name}`)];
const FONTS = ['4rem "IM Fell English"', 'italic 4rem "IM Fell English"', '700 3rem "Cinzel"'];

let isEscapeArmed = false;
let arming = 0;
let askedAt = 0;
let pulse = 0;
let pictures = [];

function isShown() {
  return !byId("pause").hidden;
}

function isAsking() {
  return !byId("note").hidden;
}

function ask(isWanted) {
  byId("note").hidden = !isWanted;
  byId("pause").classList.toggle("asking", isWanted);
  askedAt = Date.now();
  toGame("ask", { on: isWanted });
  pick(isWanted ? "stay" : "quit");
}

function leave() {
  hideLetter();
  toGame("close");
}

function choose(id) {
  if (id === "resume") leave();
  else if (id === "quit") ask(true);
  else if (id === "stay") ask(false);
  else if (id === "leave") quitLater();
  else toGame("choose", { id });
}

function quitLater() {
  if (Date.now() - askedAt >= LEAVE_GUARD_MS) toGame("quit");
}

function beat() {
  toGame("pulse");
  drawClock();
}

function hideLetter() {
  window.clearInterval(pulse);
  byId("pause").hidden = true;
  byId("note").hidden = true;
  byId("pause").classList.remove("asking", "arriving");
}

function confirmDrawn(turn) {
  requestAnimationFrame(() => requestAnimationFrame(() => toGame("drawn", { turn })));
}

function showLetter(data) {
  hideLetter();
  setTexts(data.locale, data.texts);
  armEscapeLater();
  picked = "";
  byId("list").replaceChildren();
  byId("pause").hidden = false;
  takeEntries(data.entries);
  takeLive(data.live);
  takeScene(data.scene);
  byId("pause").classList.add("arriving");
  pulse = window.setInterval(beat, PULSE_MS);
  confirmDrawn(data.turn);
}

function updateLetter({ entries: next, live: person }) {
  if (!isShown()) return;
  takeEntries(next);
  takeLive(person);
}

function armEscapeLater() {
  isEscapeArmed = false;
  clearTimeout(arming);
  arming = setTimeout(() => {
    isEscapeArmed = true;
  }, ESCAPE_ARM_MS);
}

function onKeyUp(event) {
  if (isShown() && event.code === "Escape") isEscapeArmed = true;
}

function goBack() {
  if (!isEscapeArmed) return;
  if (isAsking()) ask(false);
  else leave();
}

function onKey(event) {
  if (!isShown()) return;
  const way = STEPS[event.code];
  if (event.code !== "Escape" && !way && !CONFIRM.has(event.code)) return;
  event.preventDefault();
  if (way) step(way);
  else if (event.repeat) return;
  else if (event.code === "Escape") goBack();
  else choose(picked);
}

function choiceAt(event) {
  const el = event.target.closest?.(".choice");
  return el && choices().includes(el) ? el.dataset.id : "";
}

function onMove(event) {
  const id = choiceAt(event);
  if (id && id !== picked && (event.movementX || event.movementY)) pick(id);
}

function onClick(event) {
  const id = choiceAt(event);
  if (!id) return;
  pick(id);
  choose(id);
}

function loadPicture(name) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(`art/${name}.webp is missing`));
    image.src = `art/${name}.webp`;
  });
}

function loadFonts() {
  const waited = new Promise((resolve) => window.setTimeout(resolve, FONT_WAIT_MS));
  return Promise.race([Promise.allSettled(FONTS.map((font) => document.fonts.load(font))), waited]);
}

function prepare() {
  return Promise.all([Promise.all(IMAGES.map(loadPicture)), loadFonts()]).then(([loaded]) => {
    pictures = loaded;
  });
}

fromGame("rw-pause:open", showLetter);
fromGame("rw-pause:letter", updateLetter);
fromGame("rw-pause:scene", (next) => isShown() && takeScene(next));
fromGame("rw-pause:refused", () => say(t("refused")));
fromGame("rw-pause:close", hideLetter);
window.addEventListener("keydown", onKey);
window.addEventListener("keyup", onKeyUp);
window.addEventListener("mousemove", onMove);
window.addEventListener("click", onClick);
window.addEventListener("resize", () => isShown() && pick(picked));

const prepared = prepare().then(() => toGame("ready"));
