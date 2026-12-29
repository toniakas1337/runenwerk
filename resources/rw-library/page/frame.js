// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const LEAF_LEFT = "M750 58C700 27 600 25.6 470 28L44 36V864L470 856C600 853.6 700 855 750 882Z";
const LEAF_RIGHT = "M750 58C800 27 900 25.6 1030 28L1456 36V864L1030 856C900 853.6 800 855 750 882Z";
const TOME_COVER = "M750 34C700 7 600 5.7 470 8L22 16V884L470 876C600 873.7 700 875 750 900C800 875 900 873.7 1030 876L1478 884V16L1030 8C900 5.7 800 7 750 34Z";
const PAPER_EDGES = [6, 11, 16];
const STITCH_HEIGHTS = [170, 310, 450, 590, 730];
const TOME_CORNERS = [[62, 54], [1438, 54], [62, 846], [1438, 846]];
const CASE_OUTER = "M30 890V70C30 30 60 12 110 12H860C910 12 940 30 940 70V890Z";
const CASE_INNER = "M54 866V136H916V866Z";
const SLIP_OUTER = "M990 60H1450L1476 86V814L1450 840H990L964 814V86Z";
const PLANKS = [440, 780];
const CHAIN_RUNS = [[[40, 210], [930, 660]], [[930, 210], [40, 660]]];
const LINK_LENGTH = 34;
const MOON = "M17 3A10 10 0 1 0 23 17A8 8 0 0 1 17 3Z";
const ASK_AGAIN_MS = 4000;

let isOrdering = false;

function toneOf(id, stops, box = {}) {
  return shape("linearGradient", { id, ...box }, stops.map(([offset, color, opacity]) => shape("stop", { offset, style: `stop-color: ${color}`, "stop-opacity": opacity })));
}

function outline(d, i, className = "stroke") {
  return setVars(shape("path", { class: className, d, pathLength: 1 }), { i });
}

function drawTome() {
  const paper = [[0, "var(--rw-tome-page-edge)", 0.98], [0.42, "var(--rw-tome-page)", 0.98], [0.5, "var(--rw-tome-fold)", 1], [0.58, "var(--rw-tome-page)", 0.98], [1, "var(--rw-tome-page-edge)", 0.98]];
  const wide = { gradientUnits: "userSpaceOnUse", x1: 44, x2: 1456, y1: 0, y2: 0 };
  byId("binding").replaceChildren(
    shape("defs", {}, [toneOf("paper-tone", paper, wide), toneOf("fold-tone", [[0, "#000", 0], [0.5, "#000", 0.7], [1, "#000", 0]])]),
    shape("path", { class: "cover", d: TOME_COVER }),
    outline(TOME_COVER, 0),
    ...PAPER_EDGES.flatMap((gap) => [44 - gap, 1456 + gap].map((x) => shape("path", { class: "edge", d: `M${x} ${36 + gap / 2}V${864 - gap / 2}` }))),
    ...[LEAF_LEFT, LEAF_RIGHT].flatMap((d) => [shape("path", { class: "paper", d }), outline(d, 2, "stroke strong")]),
    shape("rect", { class: "fold", x: 700, y: 60, width: 100, height: 816 }),
    ...STITCH_HEIGHTS.map((y) => shape("path", { class: "glint", d: glintPath(750, y, 5) })),
    ...TOME_CORNERS.map(([x, y]) => shape("path", { class: "glint", d: glintPath(x, y, 8) })),
  );
}

function drawCase() {
  byId("case-frame").replaceChildren(
    shape("path", { class: "wood", d: CASE_OUTER }),
    shape("path", { class: "hollow", d: CASE_INNER }),
    ...PLANKS.map((y) => shape("rect", { class: "plank", x: 54, y, width: 862, height: 24 })),
    ...PLANKS.map((y, i) => outline(`M54 ${y}H916`, i + 1, "stroke strong")),
    ...PLANKS.map((y, i) => outline(`M54 ${y + 24}H916`, i + 1)),
    outline(CASE_OUTER, 0, "stroke strong"),
    outline(CASE_INNER, 1),
    shape("path", { class: "slip", d: SLIP_OUTER }),
    outline(SLIP_OUTER, 2, "stroke strong"),
    shape("path", { class: "glint", d: glintPath(485, 12, 11) }),
    ...[[1220, 60], [1220, 840]].map(([x, y]) => shape("path", { class: "glint", d: glintPath(x, y, 9) })),
  );
}

function drawChain([[ax, ay], [bx, by]]) {
  const length = Math.hypot(bx - ax, by - ay);
  const amount = Math.floor(length / LINK_LENGTH);
  const angle = (Math.atan2(by - ay, bx - ax) * 180) / Math.PI;
  const links = Array.from({ length: amount }, (_, index) => {
    const isSide = index % 2 === 1;
    return shape("rect", { class: isSide ? "link side" : "link", x: index * LINK_LENGTH - 6, y: isSide ? -3 : -13, width: 46, height: isSide ? 6 : 26, rx: isSide ? 3 : 13 });
  });
  return shape("g", { transform: `translate(${ax} ${ay}) rotate(${round(angle)})` }, links);
}

function drawSigil(el, seed) {
  const sign = shape("path", { class: "sign", d: RUNES[seed % RUNES.length], transform: "translate(-20 -27.5) scale(2.5)" });
  el.replaceChildren(rim(92), shape("g", { class: "moving" }, [runeWreath(66, 12, 0.5)]), sign);
}

function buildMoon(isFull) {
  return shape("svg", { class: isFull ? "moon full" : "moon", viewBox: "0 0 26 26" }, [shape("path", { d: MOON })]);
}

function seedOf(id) {
  return [...id].reduce((sum, letter) => (sum * 31 + letter.charCodeAt(0)) % 9973, 7);
}

function order(data) {
  if (isOrdering) return;
  isOrdering = true;
  if (inGame) toGame("do", data);
  else playPreview(data);
}

function endOrder() {
  isOrdering = false;
}

function fillLine(id, text) {
  byId(id).textContent = text;
  byId(id).hidden = !text;
}

function restart(el, className) {
  el.classList.remove(className);
  void el.getBoundingClientRect();
  el.classList.add(className);
}

function confirmTwice(button, key, run) {
  button.dataset.t = key;
  button.textContent = t(key);
  button.addEventListener("click", () => {
    if (button.classList.contains("asks")) return run();
    button.classList.add("asks");
    button.textContent = t("staff.sure");
    window.setTimeout(() => {
      button.classList.remove("asks");
      button.textContent = t(key);
    }, ASK_AGAIN_MS);
    return undefined;
  });
}

drawTome();
drawCase();
byId("chains").replaceChildren(...CHAIN_RUNS.map(drawChain));
