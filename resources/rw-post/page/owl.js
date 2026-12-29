// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const MEDALLION_RADIUS = 106;
const MEDALLION_RUNES = 24;
const AWAY_MS = 1500;
const BUSY_MS = 8000;
const FEATHERS = [[0, 8], [-13, 14], [13, 14], [0, 22], [-13, 28], [13, 28], [0, 36]];
const WING = "M35 -14C60 6 58 40 30 58C36 40 38 20 34 0M50 18C48 30 42 42 34 50M54 4C54 10 53 16 50 22";
const SEAL_DROP = "M0 -27C9 -31 17 -24 20 -19C29 -15 30 -5 27 2C31 11 24 20 16 21C10 30 -3 30 -9 25C-20 27 -27 18 -25 9C-32 1 -28 -11 -20 -15C-18 -25 -8 -30 0 -27Z";

const medallion = byId("medallion");
let busyTimer = 0;
let awayTimer = 0;

function owlLine(d, className = "owl-line") {
  return shape("path", { class: className, d });
}

function buildEye(x) {
  return [
    shape("circle", { class: "owl-line", cx: x, cy: -24, r: 15 }),
    shape("circle", { class: "owl-eye", cx: x, cy: -24, r: 8.5 }),
    shape("circle", { class: "owl-pupil", cx: x, cy: -24, r: 4.6 }),
  ];
}

function buildOwlPost() {
  return shape("g", { transform: "translate(0 70)" }, [
    shape("path", { class: "owl-post", d: "M-24 -10H24V14H-24ZM-24 -10L0 5L24 -10" }),
    shape("circle", { class: "owl-seal", cy: 4, r: 4.6 }),
  ]);
}

function drawMedallion() {
  byId("medallion-rim").append(rim(MEDALLION_RADIUS), runeWreath(76, MEDALLION_RUNES, 0.62));
  byId("owl").append(
    shape("g", { transform: "translate(0 -2) scale(.92)" }, [
      shape("path", { class: "owl-fill", d: "M-37 -60C-28 -46 28 -46 37 -60C46 -30 42 40 0 62C-42 40 -46 -30 -37 -60Z" }),
      shape("g", { class: "owl-wing" }, [owlLine(WING), shape("g", { transform: "scale(-1 1)" }, [owlLine(WING)])]),
      owlLine("M-37 -60C-28 -46 28 -46 37 -60C46 -30 42 40 0 62C-42 40 -46 -30 -37 -60Z", "owl-line bold"),
      owlLine("M-30 -42C-18 -42 -6 -36 0 -28C6 -36 18 -42 30 -42"),
      shape("g", { class: "owl-eyes" }, [...buildEye(-16), ...buildEye(16)]),
      owlLine("M0 -18L-5 -9L0 1L5 -9Z", "owl-line bold"),
      ...FEATHERS.map(([x, y]) => owlLine(`M${x - 5} ${y}Q${x} ${y + 8} ${x + 5} ${y}`)),
      buildOwlPost(),
    ]),
  );
}

function drawWires() {
  byId("wires").append(
    shape("path", { class: "stroke", pathLength: 1, d: "M560 150H60" }),
    shape("path", { class: "stroke", pathLength: 1, d: "M780 150H1280" }),
    shape("path", { class: "thread", pathLength: 1, d: "M510 260V900" }),
    shape("path", { class: "glint", d: glintPath(60, 150, 7) }),
    shape("path", { class: "glint", d: glintPath(1280, 150, 7) }),
    shape("path", { class: "glint", d: glintPath(510, 260, 5) }),
    shape("path", { class: "glint", d: glintPath(510, 900, 5) }),
  );
}

function drawEnvelope() {
  byId("envelope").append(
    shape("path", { class: "envelope-back", d: "M-140 -80H140V90H-140Z" }),
    setVars(shape("path", { class: "stroke strong", pathLength: 1, d: "M-140 -80H140V90H-140Z" }), { i: 0 }),
    setVars(shape("path", { class: "stroke", pathLength: 1, d: "M-140 -80L0 26L140 -80" }), { i: 1 }),
    setVars(shape("path", { class: "stroke", pathLength: 1, d: "M-140 90L-34 0M140 90L34 0" }), { i: 2 }),
    shape("path", { class: "glint", d: glintPath(-140, -80, 7) }),
    shape("path", { class: "glint", d: glintPath(140, -80, 7) }),
    shape("path", { class: "glint", d: glintPath(-140, 90, 7) }),
    shape("path", { class: "glint", d: glintPath(140, 90, 7) }),
    buildSeal(5, "translate(0 24) scale(.9)"),
  );
}

function buildSeal(rune, transform = "") {
  return shape("g", { transform }, [
    shape("path", { class: "seal-drop", d: SEAL_DROP }),
    shape("circle", { class: "seal-ring", r: 19 }),
    shape("path", { class: "seal-rune", transform: "translate(-8 -11)", d: RUNES[rune] }),
  ]);
}

function drawWax() {
  byId("wax").append(
    shape("path", { class: "wax-drop", transform: "scale(1.25)", d: SEAL_DROP }),
    shape("circle", { class: "wax-ring", r: 24 }),
    shape("path", { class: "wax-rune", transform: "translate(-9.6 -13.2) scale(1.2)", d: RUNES[5] }),
  );
}

function setBusy(isBusy) {
  clearTimeout(busyTimer);
  medallion.classList.toggle("busy", isBusy);
  if (isBusy) busyTimer = setTimeout(() => setBusy(false), BUSY_MS);
}

function flyAway() {
  clearTimeout(awayTimer);
  medallion.classList.remove("away");
  void medallion.offsetWidth;
  medallion.classList.add("away");
  sparkBurst(...centerOf(medallion), { count: 40, force: 2 });
  awayTimer = setTimeout(() => medallion.classList.remove("away"), AWAY_MS);
}

drawMedallion();
drawWires();
drawEnvelope();
drawWax();
