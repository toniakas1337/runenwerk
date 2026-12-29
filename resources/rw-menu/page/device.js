// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const R_LIMB = 372;
const R_STATION = 361;
const THORNS = [14, 49, 81, 118, 161, 197, 233, 262, 304, 339];
const TRAIL_LINKS = 7;
const RUN_UP_DEGREES = 230;
const RUN_UP_MS = 880;
const SWING_MS = 560;
const SWAP_MS = 170;
const SPARKS_FROM = 1.2;

const device = byId("device");
const pointer = byId("pointer");
const trail = shape("g", { class: "trail" });
const areas = [...document.querySelectorAll("#lens .area")];
const STEP_DEGREES = 360 / areas.length;
const stations = areas.map(buildStation);

let station = 0;
let pointerAngle = 0;
let runesAngle = 0;
let reteAngle = 0;
let stopPointer = () => {};
let isFirstIntro = true;

function drawLimb() {
  byId("limb").append(
    shape("circle", { class: "band", r: 362 }),
    circleStroke(352, 1),
    circleStroke(R_LIMB, 2, "stroke strong"),
    circleStroke(379, 3),
    shape("path", { class: "ticks", d: tickPath(2, 352, 357, 365, 5) }),
  );
}

function drawRuneRing() {
  byId("rune-ring").firstElementChild.append(circleStroke(346, 1), circleStroke(318, 0), runeWreath(332, 48));
}

function drawRete() {
  const chart = byId("rete").firstElementChild;
  chart.append(
    shape("circle", { class: "ecliptic", cy: -66, r: 236 }),
    shape("circle", { class: "ecliptic", cy: -66, r: 228 }),
    circleStroke(310, 0),
    circleStroke(302, 0),
  );
  for (const thorn of THORNS) {
    const [x, y] = polar(thorn, 286);
    chart.append(
      shape("path", { class: "thorn", d: `M${polar(thorn - 5, 302)}Q${polar(thorn - 1, 298)} ${x},${y}` }),
      shape("path", { class: "glint", d: glintPath(x, y, 3.6) }),
    );
  }
}

function drawPointer() {
  for (let i = 0; i < TRAIL_LINKS; i += 1) {
    trail.append(shape("path", { d: arcPath(R_LIMB, -18 - i * 8, -10 - i * 8), opacity: (0.9 * (TRAIL_LINKS - i)) / TRAIL_LINKS }));
  }
  pointer.append(
    shape("line", { class: "ruler", y1: -296, y2: 296 }),
    trail,
    shape("path", { class: "gleam-arc", d: arcPath(R_LIMB, -9, 9) }),
    shape("path", { class: "needle", d: "M0 -341L5 -315L0 -300L-5 -315Z" }),
    shape("path", { class: "gem", d: glintPath(0, -293, 4.4) }),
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

function buildStation(area, index) {
  const [x, y] = polar(index * STEP_DEGREES, R_STATION);
  const side = index === 0 ? "top" : x > 0 ? "right" : "left";
  const button = build("button", `station ${side}`);
  const label = build("span", "station-name");
  label.dataset.t = `areas.${area.dataset.area}`;
  button.type = "button";
  button.append(buildSeal(Number(area.dataset.rune)), label);
  button.addEventListener("click", () => switchTo(index));
  button.addEventListener("mouseenter", () => sparkBurst(...centerOf(button), { count: 7, force: 0.6 }));
  return setVars(button, { x, y, i: index });
}

function pointerSpot(angle) {
  const [mx, my] = centerOf(device);
  const [x, y] = polar(angle, R_LIMB);
  return [mx + x * unit(), my + y * unit()];
}

function setPointer(angle, pace) {
  pointerAngle = angle;
  pointer.style.transform = `rotate(${angle}deg)`;
  trail.style.opacity = Math.min(1, Math.abs(pace) / 5);
  trail.setAttribute("transform", pace < 0 ? "scale(-1 1)" : "");
  if (Math.abs(pace) > SPARKS_FROM) sparkTrail(...pointerSpot(angle), houseColor());
}

function turnRings() {
  byId("rune-ring").style.transform = `rotate(${runesAngle}deg)`;
  byId("rete").style.transform = `rotate(${reteAngle}deg)`;
}

function markStation() {
  stations.forEach((button, index) => button.setAttribute("aria-current", String(index === station)));
}

function enterArea(area) {
  area.classList.remove("leaving");
  area.classList.add("shown");
  for (const number of area.querySelectorAll("[data-count]")) countUp(number, Number(number.dataset.count), 420);
}

function leaveArea(area) {
  area.classList.remove("shown");
  area.classList.add("leaving");
  window.setTimeout(() => area.classList.remove("leaving"), SWAP_MS);
}

function switchTo(target) {
  if (target === station) return;
  const way = ((((target * STEP_DEGREES - pointerAngle) % 360) + 540) % 360) - 180;
  leaveArea(areas[station]);
  station = target;
  runesAngle -= way * 0.5;
  reteAngle += way * 0.35;
  turnRings();
  setVars(device, { delay: "60ms" });
  stopPointer();
  stopPointer = glide(pointerAngle, pointerAngle + way, SWING_MS, setPointer, () => {
    setPointer(pointerAngle, 0);
    sparkBurst(...pointerSpot(pointerAngle), { count: 16, force: 0.9 });
  });
  markStation();
  enterArea(areas[station]);
}

function switchBy(step) {
  switchTo((station + step + areas.length) % areas.length);
}

function openDevice() {
  const isLong = isFirstIntro && !isReducedMotion;
  isFirstIntro = false;
  stopPointer();
  station = 0;
  runesAngle = 0;
  reteAngle = 0;
  turnRings();
  for (const area of areas) area.classList.remove("shown", "leaving");
  setVars(device, { delay: isLong ? "90ms" : "40ms" });
  playIntro(device, isLong ? "long" : "short");
  markStation();
  enterArea(areas[0]);
  sparkBurst(...centerOf(device), { count: isLong ? 54 : 14, force: isLong ? 2.6 : 1.2 });
  if (isLong) stopPointer = glide(-RUN_UP_DEGREES, 0, RUN_UP_MS, setPointer, () => setPointer(0, 0));
  else setPointer(0, 0);
}

function closeDevice() {
  stopPointer();
  device.classList.remove("open");
  clearSparks();
}

drawLimb();
drawRuneRing();
drawRete();
drawPointer();
byId("stations").append(...stations);
