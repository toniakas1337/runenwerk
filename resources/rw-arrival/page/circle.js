// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const R_RING = 360;
const R_RUNES = 226;
const RUNE_COUNT = 36;
const HOUSE_DEGREES = [305, 55, 235, 125];
const ARC_DEGREES = 17;
const SWING_MS = 620;
const PONDER_DEGREES = 1080;
const TRAIL_FROM = 1.2;

const device = byId("device");
const pointer = byId("pointer");

let pointerDegrees = 0;
let stopPointer = () => {};

function drawDevice() {
  byId("ring").append(rim(R_RING));
  byId("rune-ring").firstElementChild.append(circleStroke(R_RUNES - 14, 0), circleStroke(R_RUNES + 14, 1), runeWreath(R_RUNES, RUNE_COUNT, 0.85));
  pointer.append(
    shape("path", { class: "gleam-arc", d: arcPath(R_RING, -ARC_DEGREES, ARC_DEGREES) }),
    shape("path", { class: "needle", d: "M0 -272L5 -259L0 -246L-5 -259Z" }),
  );
}

function buildSetting() {
  return shape("svg", { class: "setting", viewBox: "-110 -110 220 220", "aria-hidden": "true" }, [
    shape("path", { class: "rays", d: tickPath(15, 92, 99, 106, 2) }),
    shape("circle", { class: "moon", r: 95 }),
    shape("circle", { class: "base", r: 85 }),
    shape("circle", { class: "glow", r: 85 }),
    shape("circle", { class: "circlet", r: 77 }),
  ]);
}

function buildHouse(house, index, onPick) {
  const degrees = HOUSE_DEGREES[index % HOUSE_DEGREES.length];
  const [x, y] = polar(degrees, R_RING);
  const button = build("button", x > 0 ? "house right" : "house left");
  const sign = build("span", "sign");
  sign.append(build("strong", "", house.label), build("span", "motto", house.motto), build("em", "rank"));
  button.type = "button";
  button.dataset.house = house.key;
  button.dataset.degrees = degrees;
  button.append(buildSetting(), buildCrest(house.key), sign);
  button.addEventListener("click", () => onPick(house.key));
  return setVars(button, { x, y, n: index });
}

function colorOf(el) {
  return getComputedStyle(el).getPropertyValue("--rw-house-rgb").trim().split(/\s+/).join(",");
}

function pointerTip(degrees) {
  const [mx, my] = centerOf(device);
  const [x, y] = polar(degrees, R_RING);
  return [mx + x * unit(), my + y * unit()];
}

function setPointer(degrees, speed) {
  pointerDegrees = degrees;
  pointer.style.transform = `rotate(${degrees}deg)`;
  if (Math.abs(speed) > TRAIL_FROM) sparkTrail(...pointerTip(degrees), colorOf(device));
}

function pointAt(button) {
  const turn = ((((Number(button.dataset.degrees) - pointerDegrees) % 360) + 540) % 360) - 180;
  stopPointer();
  pointer.classList.remove("resting");
  stopPointer = glide(pointerDegrees, pointerDegrees + turn, SWING_MS, setPointer);
}

function ponder(duration) {
  stopPointer();
  pointer.classList.remove("resting");
  stopPointer = glide(pointerDegrees, pointerDegrees + PONDER_DEGREES, duration, setPointer);
}

function restPointer() {
  stopPointer();
  pointer.classList.add("resting");
}

function openDevice() {
  restPointer();
  playIntro(device, "long");
  sparkBurst(...centerOf(device), { count: 54, force: 2.6 });
}

function closeDevice() {
  stopPointer();
  device.classList.remove("open");
  clearSparks();
}

drawDevice();
