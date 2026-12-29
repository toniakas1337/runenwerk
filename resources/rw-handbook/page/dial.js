// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const R_RIM = 262;
const R_RUNES = 216;
const RUNE_COUNT = 40;
const NAME_GAP = 38;
const FIRST_DEGREE = 22.5;
const STEP_DEGREES = 15;
const TRAIL_LINKS = 6;
const RUN_UP_DEGREES = 150;
const RUN_UP_MS = 820;
const SWING_MS = 520;
const TRAIL_FROM = 1.2;

const dial = byId("dial");
const pointer = byId("pointer");
const trail = shape("g", { class: "trail" });

let pointerDegree = FIRST_DEGREE;
let runeDegree = 0;
let stopPointer = () => {};
let isFirstIntro = true;

function degreeOf(index) {
  return FIRST_DEGREE + index * STEP_DEGREES;
}

function drawDial() {
  byId("limbus").append(rim(R_RIM));
  byId("rune-ring").firstElementChild.append(circleStroke(R_RUNES - 13, 0), circleStroke(R_RUNES + 13, 1), runeWreath(R_RUNES, RUNE_COUNT, 0.8));
}

function drawPointer() {
  for (let i = 0; i < TRAIL_LINKS; i += 1) {
    trail.append(shape("path", { d: arcPath(R_RIM, -14 - i * 6, -8 - i * 6), opacity: (0.9 * (TRAIL_LINKS - i)) / TRAIL_LINKS }));
  }
  pointer.append(
    shape("line", { class: "ruler", y1: -190, y2: -246 }),
    trail,
    shape("path", { class: "gleam-arc", d: arcPath(R_RIM, -8, 8) }),
    shape("path", { class: "needle", d: "M0 -247L4.5 -228L0 -216L-4.5 -228Z" }),
    shape("path", { class: "gem", d: glintPath(0, -209, 3.6) }),
  );
}

function buildSeal(rune) {
  return shape("svg", { class: "seal", viewBox: "-28 -28 56 56", "aria-hidden": "true" }, [
    shape("circle", { class: "seal-face", r: 24 }),
    shape("circle", { class: "seal-glow", r: 24 }),
    shape("circle", { class: "seal-wreath", r: 18.5 }),
    shape("path", { class: "seal-rune", transform: "translate(-8.8 -12.1) scale(1.1)", d: RUNES[rune] }),
  ]);
}

function buildStation(section, index, onChoice) {
  const [x, y] = polar(degreeOf(index), R_RIM);
  const [ax, ay] = polar(degreeOf(index), NAME_GAP);
  const station = build("button", "station");
  const seal = buildSeal(Number(section.dataset.rune));
  const label = build("span", "station-name");
  station.type = "button";
  label.dataset.t = `chapters.${section.dataset.chapter}.title`;
  station.append(seal, setVars(label, { ax, ay }));
  station.addEventListener("click", () => onChoice(index));
  station.addEventListener("mouseenter", () => sparkBurst(...centerOf(seal), { count: 7, force: 0.6 }));
  return setVars(station, { x, y, n: index });
}

function pointerSpot(degree) {
  const [mx, my] = centerOf(dial);
  const [x, y] = polar(degree, R_RIM);
  return [mx + x * unit(), my + y * unit()];
}

function setPointer(degree, speed) {
  pointerDegree = degree;
  pointer.style.transform = `rotate(${degree}deg)`;
  trail.style.opacity = Math.min(1, Math.abs(speed) / 4);
  trail.setAttribute("transform", speed < 0 ? "scale(-1 1)" : "");
  if (Math.abs(speed) > TRAIL_FROM) sparkTrail(...pointerSpot(degree));
}

function swingTo(index) {
  const target = degreeOf(index);
  runeDegree -= (target - pointerDegree) * 0.6;
  byId("rune-ring").style.transform = `rotate(${runeDegree}deg)`;
  stopPointer();
  stopPointer = glide(pointerDegree, target, SWING_MS, setPointer, () => {
    setPointer(target, 0);
    sparkBurst(...pointerSpot(target), { count: 16, force: 0.9 });
  });
}

function openDial(index) {
  const isLong = isFirstIntro && !isReducedMotion;
  const target = degreeOf(index);
  isFirstIntro = false;
  stopPointer();
  playIntro(dial, isLong ? "long" : "short");
  sparkBurst(...centerOf(dial), { count: isLong ? 48 : 14, force: isLong ? 2.4 : 1.2 });
  if (isLong) stopPointer = glide(target - RUN_UP_DEGREES, target, RUN_UP_MS, setPointer, () => setPointer(target, 0));
  else setPointer(target, 0);
}

function closeDial() {
  stopPointer();
  dial.classList.remove("open");
  clearSparks();
}

drawDial();
drawPointer();
