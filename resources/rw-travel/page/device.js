// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const DIAL_RIM = 236;
const DIAL_RUNES = 214;
const RUNE_COUNT = 24;
const SPOKES = 10;
const RED_MS = 900;
const FLAME = "M0 0C-15 -4 -17 -20 -8 -32C-7 -25 -3 -23 -2 -27C-3 -37 2 -44 6 -50C5 -40 16 -32 15 -17C14 -6 9 -1 0 0Z";
const TONGUES = [
  { x: -96, size: 3.2, layer: "outer" },
  { x: 92, size: 3.4, layer: "outer" },
  { x: -40, size: 4.6, layer: "outer" },
  { x: 38, size: 5.2, layer: "outer" },
  { x: -66, size: 2.4, layer: "inner" },
  { x: 62, size: 2.6, layer: "inner" },
  { x: 0, size: 3.8, layer: "inner" },
];

let inFlight = false;

function buildFire() {
  return shape(
    "g",
    { class: "fire" },
    TONGUES.map(({ x, size, layer }, k) =>
      shape("g", { transform: `translate(${x} ${190 - Math.abs(x) * 0.42}) scale(${size})` }, [setVars(shape("path", { class: `tongue ${layer}`, d: FLAME }), { k })]),
    ),
  );
}

function buildWheel() {
  const spokes = Array.from({ length: SPOKES }, (_, index) => {
    const angle = (360 / SPOKES) * index;
    return `M${polar(angle, 40).join(" ")}L${polar(angle, 176).join(" ")}`;
  });
  return shape("g", { class: "wheel" }, [shape("circle", { r: 34 }), shape("circle", { r: 184 }), shape("path", { d: spokes.join("") })]);
}

function drawDevice(mode) {
  const inside = { floo: buildFire, stop: buildWheel }[mode];
  const wreath = runeWreath(DIAL_RUNES, RUNE_COUNT, 0.7);
  byId("device").replaceChildren(rim(DIAL_RIM), wreath, circleStroke(DIAL_RUNES - 20, 2), ...(inside ? [inside()] : []));
}

function order(data) {
  if (inFlight) return;
  inFlight = true;
  if (inGame) toGame("do", data);
  else playPreview(data);
}

function put(id, text) {
  byId(id).textContent = text;
  byId(id).hidden = !text;
}

function coins(amount) {
  return amount === 0 ? t("free") : plural("coins", amount, { amount: amount.toLocaleString(textCode) });
}

function farAway(metres) {
  if (metres === null) return "";
  if (metres < 1000) return t("metres", { amount: metres.toLocaleString(textCode) });
  return t("kilometres", { amount: (metres / 1000).toLocaleString(textCode, { maximumFractionDigits: 1 }) });
}

function lasting(seconds) {
  if (seconds < 60) return plural("seconds", seconds);
  const minutes = Math.round(seconds / 30) / 2;
  return plural("minutes", minutes, { amount: minutes.toLocaleString(textCode) });
}

function listOf(...facts) {
  return facts.filter(Boolean).join(", ");
}

function shudder(el) {
  el.classList.remove("invalid");
  void el.offsetWidth;
  el.classList.add("invalid");
  window.setTimeout(() => el.classList.remove("invalid"), RED_MS);
}
