// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const KETTLE_RIM = 277;
const KETTLE_LUGS = [60, 180, 300];
const STEEP_RADIUS = 291;
const FULL_ARC = 359.9;
const CLOCK_MS = 250;
const NO_COLOR = "#5b6a86";

let brewing = null;
let stir = null;
let clockTimer = 0;
let steepArc = null;
let spoon = null;

function drawKettle() {
  steepArc = shape("path", { class: "steep", d: "" });
  byId("kettle").append(
    ...KETTLE_LUGS.map((angle) => shape("circle", { class: "lug", cx: polar(angle, 290)[0], cy: polar(angle, 290)[1], r: 13 })),
    shape("circle", { class: "iron", r: KETTLE_RIM + 6 }),
    circleStroke(KETTLE_RIM - 5, 0),
    circleStroke(KETTLE_RIM + 17, 1),
    shape("path", { class: "sheen", d: arcPath(KETTLE_RIM + 7, 292, 338) }),
    shape("path", { class: "sheen", d: arcPath(KETTLE_RIM + 7, 118, 140) }),
    steepArc,
  );
}

function clockText(ms) {
  const seconds = Math.ceil(ms / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

function buildNeed({ name, held, amount }) {
  const row = build("li", held >= amount ? "enough" : "");
  row.append(build("span", "", name), build("i", "leader"), build("em", "", t("cauldron.needs", { held, amount })));
  return row;
}

function setBrew({ name, note = "", needs = [], clock = "", line = "", canStir = false, canCollect = false, color }) {
  setVars(device, { tint: color || NO_COLOR });
  byId("brew-name").textContent = name;
  byId("brew-note").textContent = note;
  byId("needs").replaceChildren(...needs.map(buildNeed));
  byId("clock").textContent = clock;
  byId("clock").hidden = !clock;
  byId("obstacle").textContent = line;
  byId("stir").hidden = !canStir;
  byId("collect").hidden = !canCollect;
}

function showRecipe(recipe) {
  stopClock();
  if (!recipe) {
    setBrew({ name: t("cauldron.none") });
    return;
  }
  setBrew({
    name: recipe.name,
    color: recipe.color,
    needs: recipe.needs,
    note: recipe.isStrong ? t("cauldron.strong") : "",
    line: recipe.obstacle,
    canStir: !recipe.obstacle,
  });
  setYield(recipe.amount, recipe.seconds);
}

function setYield(amount, seconds) {
  const minutes = (seconds / 60).toLocaleString(textCode, { maximumFractionDigits: 1 });
  setSide("left", { label: t("side.yield"), value: amount, note: plural("side.yieldNote", amount) });
  setSide("right", { label: t("side.time"), value: minutes, note: plural("side.timeNote", seconds / 60) });
}

function stopClock() {
  window.clearInterval(clockTimer);
  brewing = null;
  device.classList.remove("ready");
  if (steepArc) steepArc.setAttribute("d", "");
}

function paintClock() {
  const left = Math.max(0, brewing.until - performance.now());
  const isDone = left === 0;
  const share = brewing.total > 0 ? 1 - left / brewing.total : 1;
  steepArc.setAttribute("d", arcPath(STEEP_RADIUS, 0, Math.max(0.1, Math.min(1, share) * FULL_ARC)));
  if (!isDone) {
    byId("clock").textContent = clockText(left);
    return;
  }
  window.clearInterval(clockTimer);
  device.classList.toggle("ready", brewing.isHere);
  setBrew({
    name: brewing.name,
    color: brewing.color,
    note: t("cauldron.ready"),
    line: brewing.isHere ? "" : t("cauldron.elsewhere"),
    canCollect: brewing.isHere,
  });
}

function showBrew(data) {
  stopClock();
  brewing = { ...data, until: performance.now() + data.left };
  setBrew({
    name: data.name,
    color: data.color,
    note: t("cauldron.simmers"),
    clock: clockText(data.left),
    line: data.isHere ? "" : t("cauldron.elsewhere"),
  });
  setYield(data.amount, data.total / 1000);
  clockTimer = window.setInterval(paintClock, CLOCK_MS);
  paintClock();
}

function drawMark(angle, width) {
  const [cx, cy] = polar(angle, RING);
  return [
    shape("path", { class: "mark", d: arcPath(RING, angle - width, angle + width) }),
    shape("circle", { class: "mark-core", cx, cy, r: 5 }),
  ];
}

function stirAngle() {
  return ((performance.now() - stir.start) / stir.lapMs) * 360;
}

function turnSpoon() {
  if (!stir) return;
  const angle = stirAngle();
  spoon.setAttribute("transform", `rotate(${round(Math.min(360, angle))})`);
  if (angle < 360) {
    requestAnimationFrame(turnSpoon);
    return;
  }
  const { id, presses, done } = stir;
  stopStirring();
  done({ id, presses });
}

function startStirring(data, recipe, done) {
  stopClock();
  setBrew({ name: recipe.name, color: recipe.color, note: t("cauldron.stirring") });
  spoon = shape("g", {}, [
    shape("line", { class: "spoon", y1: -250, y2: -RING }),
    shape("circle", { class: "spoon-tip", cy: -RING, r: 8 }),
  ]);
  byId("stirring").replaceChildren(...data.marks.flatMap((angle) => drawMark(angle, data.window)), spoon);
  byId("stirring").removeAttribute("hidden");
  byId("footer-hint").textContent = t("stirHint");
  device.classList.add("stirring");
  stir = { ...data, presses: [], done, start: performance.now() };
  requestAnimationFrame(turnSpoon);
}

function press() {
  if (!stir || stir.presses.length >= stir.marks.length) return;
  const angle = round(stirAngle());
  const hit = stir.marks.findIndex((mark) => Math.abs(mark - angle) <= stir.window);
  stir.presses.push(angle);
  if (hit < 0) {
    shudder();
    return;
  }
  const core = byId("stirring").querySelectorAll(".mark-core")[hit];
  core.classList.add("hit");
  sparkBurst(...centerOf(core), { count: 26, force: 1.6 });
}

function stopStirring() {
  stir = null;
  device.classList.remove("stirring");
  byId("stirring").setAttribute("hidden", "");
  byId("footer-hint").textContent = t("hint");
}

drawKettle();
