// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const RING = 372;
const RUNE_TRACK = 394;
const RUNE_COUNT = 36;
const RUNE_STEP = 30;
const SIDE_RING = 112;
const RED_MS = 1100;
const EMBER = "--rw-ember-rgb";
const LEFT_CENTER = 280;
const RIGHT_CENTER = 80;
const STATION_GAP = 23;
const SUM_LONG_FROM = 5;

const device = byId("device");
let stations = [];
let pointerAngle = 0;
let redTimer = 0;

function drawRings() {
  byId("limbus").append(shape("circle", { class: "band", r: RUNE_TRACK }), rim(RING), circleStroke(410, 2));
  byId("rune-ring").firstElementChild.append(runeWreath(RUNE_TRACK, RUNE_COUNT, 0.85));
  for (const layer of document.querySelectorAll(".side-dial > svg")) layer.append(rim(SIDE_RING));
}

function drawPointer() {
  byId("pointer").firstElementChild.append(
    shape("path", { class: "gleam-arc", d: arcPath(RING, -8, 8) }),
    shape("path", { class: "needle", d: "M0 -352L4 -343L0 -330L-4 -343Z" }),
  );
}

function buildSeal(rune) {
  return shape("svg", { class: "seal", viewBox: "-28 -28 56 56", "aria-hidden": "true" }, [
    shape("circle", { class: "seal-face", r: 24 }),
    shape("circle", { class: "seal-light", r: 24 }),
    shape("circle", { class: "seal-wreath", r: 18.5 }),
    shape("path", { class: "seal-rune", transform: "translate(-8.8 -12.1) scale(1.1)", d: RUNES[rune % RUNES.length] }),
  ]);
}

function spread(count) {
  const left = Math.ceil(count / 2);
  return Array.from({ length: count }, (_, index) => {
    const isLeft = index < left;
    const place = isLeft ? index : index - left;
    const offset = (place - ((isLeft ? left : count - left) - 1) / 2) * STATION_GAP;
    return isLeft ? LEFT_CENTER - offset : RIGHT_CENTER + offset;
  });
}

function buildStation(tab, angle, index, onChoice) {
  const [x, y] = polar(angle, RING);
  const station = build("button", `station ${x < 0 ? "left" : "right"}${tab.isDim ? " dim" : ""}`);
  station.type = "button";
  station.append(buildSeal(tab.rune), build("span", "station-name", tab.name));
  station.addEventListener("click", () => onChoice(tab.id));
  return setVars(station, { x, y, i: index, ...(tab.color ? { tint: tab.color } : {}) });
}

function setStations(tabs, onChoice) {
  const angles = spread(tabs.length);
  stations = tabs.map((tab, index) => ({ id: tab.id, angle: angles[index] }));
  byId("tabs").replaceChildren(...tabs.map((tab, index) => buildStation(tab, angles[index], index, onChoice)));
}

function pointAt(id) {
  const index = stations.findIndex((station) => station.id === id);
  if (index < 0) return;
  pointerAngle += ((stations[index].angle - pointerAngle + 540) % 360) - 180;
  setVars(byId("pointer"), { turn: `${pointerAngle}deg` });
  setVars(byId("rune-ring"), { turn: `${index * RUNE_STEP}deg` });
  [...byId("tabs").children].forEach((station, position) => station.setAttribute("aria-current", String(position === index)));
}

function setSide(side, { label, value, note }) {
  const [caption, sum, remark] = byId(`${side}-dial`).querySelectorAll("p");
  caption.textContent = label;
  sum.textContent = value;
  sum.classList.toggle("long", String(value).length >= SUM_LONG_FROM);
  remark.textContent = note;
}

function shudder() {
  device.classList.remove("invalid");
  void device.offsetWidth;
  device.classList.add("invalid");
  window.clearTimeout(redTimer);
  redTimer = window.setTimeout(() => device.classList.remove("invalid"), RED_MS);
}

function calm() {
  window.clearTimeout(redTimer);
  device.classList.remove("open", "invalid");
  clearSparks();
}

drawRings();
drawPointer();
