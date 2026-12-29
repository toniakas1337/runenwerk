// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const RING = 372;
const RUNE_TRACK = 394;
const RUNE_COUNT = 36;
const RUNE_STEP = 30;
const SIDE_RING = 112;
const COMET_LINKS = 14;
const FLOW_MS = 640;
const FLOW_ARC = 90;
const FLOW_DENSITY = 3;
const RED_MS = 1100;
const EMBER = "--rw-ember-rgb";
const TABS = [
  { id: "deposit", angle: 286, rune: 7 },
  { id: "withdraw", angle: 262, rune: 5 },
  { id: "transfer", angle: 74, rune: 6 },
  { id: "history", angle: 98, rune: 3 },
];

const device = byId("device");
let pointerAngle = 0;
let redTimer = 0;
let stopFlow = () => {};

function drawRings() {
  byId("limbus").append(shape("circle", { class: "band", r: RUNE_TRACK }), rim(RING), circleStroke(410, 2));
  byId("rune-ring").firstElementChild.append(runeWreath(RUNE_TRACK, RUNE_COUNT, 0.85));
  for (const dial of document.querySelectorAll(".side-dial > svg")) dial.append(rim(SIDE_RING));
}

function drawComet() {
  const tail = Array.from({ length: COMET_LINKS }, (_, i) =>
    shape("path", { d: arcPath(RING, -8 - i * 8, -1 - i * 8), opacity: (COMET_LINKS - i) / COMET_LINKS }),
  );
  byId("comet").firstElementChild.append(...tail, shape("circle", { class: "head", cy: -RING, r: 3.6 }));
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
    shape("path", { class: "seal-rune", transform: "translate(-8.8 -12.1) scale(1.1)", d: RUNES[rune] }),
  ]);
}

function buildStation(tab, index, onChoice) {
  const [x, y] = polar(tab.angle, RING);
  const station = build("button", `station ${x < 0 ? "left" : "right"}`);
  const label = build("span", "station-name");
  station.type = "button";
  label.dataset.t = `tabs.${tab.id}`;
  station.append(buildSeal(tab.rune), label);
  station.addEventListener("click", () => onChoice(tab.id));
  return setVars(station, { x, y, i: index });
}

function setUpDevice(onChoice) {
  drawRings();
  drawComet();
  drawPointer();
  byId("tabs").replaceChildren(...TABS.map((tab, index) => buildStation(tab, index, onChoice)));
}

function pointAt(id) {
  const index = TABS.findIndex((tab) => tab.id === id);
  pointerAngle += ((TABS[index].angle - pointerAngle + 540) % 360) - 180;
  setVars(byId("pointer"), { turn: `${pointerAngle}deg` });
  setVars(byId("rune-ring"), { turn: `${index * RUNE_STEP}deg` });
  [...byId("tabs").children].forEach((station, position) => station.setAttribute("aria-current", String(position === index)));
}

function replay(el, className) {
  el.classList.remove(className);
  void el.offsetWidth;
  el.classList.add(className);
}

function shudder() {
  device.classList.remove("running");
  replay(device, "invalid");
  window.clearTimeout(redTimer);
  redTimer = window.setTimeout(() => device.classList.remove("invalid"), RED_MS);
}

function spin() {
  window.clearTimeout(redTimer);
  device.classList.remove("invalid");
  replay(device, "running");
}

function pour(from, to) {
  const [ax, ay] = centerOf(from);
  const [bx, by] = centerOf(to);
  const lift = FLOW_ARC * unit();
  stopFlow();
  stopFlow = glide(0, 1, FLOW_MS, (value) => {
    const share = Math.min(1, value);
    const x = ax + (bx - ax) * share;
    const y = ay + (by - ay) * share - Math.sin(share * Math.PI) * lift;
    for (let i = 0; i < FLOW_DENSITY; i += 1) sparkTrail(x, y);
  }, () => sparkBurst(bx, by, { count: 46, force: 2.2 }));
}

function calm() {
  stopFlow();
  window.clearTimeout(redTimer);
  device.classList.remove("open", "running", "invalid");
  clearSparks();
}
