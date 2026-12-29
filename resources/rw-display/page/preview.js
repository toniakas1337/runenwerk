// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const PREVIEW_TEXTS = "../locales/de.json";
const [PREVIEW_VARIANT, PREVIEW_GROUND = "night"] = (window.location.hash.slice(1) || "counter").split(",");
const PREVIEW_GROUNDS = {
  night: "radial-gradient(60rem 40rem at 22% 30%, #6b4a22, transparent), radial-gradient(50rem 40rem at 80% 24%, #4a3320, transparent), linear-gradient(#1c1712, #0d0b0a 60%, #2a1e14)",
  day: "radial-gradient(70rem 40rem at 70% 12%, #fffdf2, transparent), linear-gradient(#b9d6f2, #f2ead2 44%, #d8cfae 46%, #b7c48f 70%, #e4dcc0)",
};
const PREVIEW_GOOD = { text: "", note: "", stock: null, amount: 1, most: 1, state: "ready", missing: 0, from: "pouch", reason: "", look: null, ways: [], field: null, action: "", confirm: "", isPayout: false };
const PREVIEW_VIEWS = {
  counter: {
    title: "Kräuter und Tränke",
    subtitle: "Hier verkauft: Marlene Finkbeiner",
    money: { cash: 42, balance: 310 },
    slot: [5, 3],
    good: { id: "3", name: "Wiggenweld-Trank", price: 12, total: 24, amount: 2, most: 8, stock: 8 },
  },
  short: {
    title: "Scherzartikel",
    money: { cash: 15, balance: null },
    slot: [6, 5],
    good: { id: "prank-toadbox", name: "Krötenschachtel", text: "Wer die Schachtel öffnet, hat gleich eine Kröte auf der Schulter.", price: 20, total: 20, missing: 5, state: "short", from: "" },
  },
  pet: {
    title: "Tierladen am Markt",
    money: { cash: 64, balance: null },
    slot: [6, 0],
    good: {
      id: "owl",
      name: "Eule",
      text: "Sitzt auf deiner Schulter und bringt deine Briefe schneller ans Ziel.",
      price: 30,
      total: 30,
      look: { number: 2, count: 5 },
      field: { label: "Wie soll es heißen?", min: 2, max: 16, suggestion: "Mondfeder", error: "Der Name braucht 2 bis 16 Zeichen." },
    },
  },
  inn: {
    title: "Gasthaus",
    money: { cash: 9, balance: null },
    extras: [{ id: "provisions", name: "Dein Proviant" }],
    slot: [9, 6],
    good: { id: "tea", name: "Tee", text: "Heiß und stark, genau richtig nach einer langen Stunde.", price: 1, total: 1, ways: [{ id: "here", name: "Gleich hier verzehren", isCurrent: true }, { id: "pack", name: "Einpacken", isCurrent: false }] },
  },
  soldout: {
    title: "Kräuter und Tränke",
    subtitle: "Hier verkauft: Marlene Finkbeiner",
    money: { cash: 42, balance: 310 },
    page: 2,
    pages: 3,
    slot: [14, 9],
    good: { id: "9", name: "Diptam", price: 3, total: 3, stock: 0, state: "soldOut", from: "" },
  },
  account: {
    title: "Kräuter und Tränke",
    subtitle: "Hier verkauft: Marlene Finkbeiner",
    money: { cash: 4, balance: 310 },
    slot: [7, 1],
    good: { id: "7", name: "Edurus-Trank", price: 18, total: 18, most: 5, stock: 5, from: "account" },
  },
};

let previewView = null;

function sendPreview(name, detail) {
  window.dispatchEvent(new CustomEvent(`rw-display:${name}`, { detail }));
}

function previewSpots(count) {
  const isPet = PREVIEW_VARIANT === "pet";
  const rows = count <= 7 ? [[count, isPet ? 0.5 : 0.36, 0]] : [[Math.floor(count / 2), 0.24, count % 2 ? 0 : 0.25], [Math.ceil(count / 2), 0.52, count % 2 ? 0 : -0.25]];
  return rows.flatMap(([amount, y, shift]) => Array.from({ length: amount }, (_, index) => ({ x: 0.5 + (index + shift - (amount - 1) / 2) * 0.118, y })));
}

function drawPreviewGoods(spots, chosen) {
  for (const [index, { x, y }] of spots.entries()) {
    const light = build("i", "placeholder");
    const size = index === chosen ? 13 : 10;
    Object.assign(light.style, {
      position: "fixed",
      left: `${x * 100}vw`,
      top: `${y * 100}vh`,
      width: `${size}rem`,
      height: `${size}rem`,
      margin: `-${size / 2}rem 0 0 -${size / 2}rem`,
      borderRadius: "50%",
      background: "radial-gradient(circle, rgb(255 240 200 / .75), rgb(201 165 92 / .45) 45%, transparent 70%)",
    });
    document.body.prepend(light);
  }
}

function playPreview({ action }) {
  if (action === "buy") sendPreview("bought", { text: `Eingesteckt: ${previewView.good.name}.` });
}

async function loadPreview() {
  await loadPreviewTexts(PREVIEW_TEXTS);
  const { slot, good, ...rest } = PREVIEW_VIEWS[PREVIEW_VARIANT];
  const spots = previewSpots(slot[0]);
  const { x, y } = spots[slot[1]];
  const floor = Math.max(...spots.map((spot) => spot.y));
  document.body.classList.add("preview");
  document.body.style.backgroundImage = PREVIEW_GROUNDS[PREVIEW_GROUND];
  drawPreviewGoods(spots, slot[1]);
  previewView = { subtitle: "", extras: [], page: 1, pages: 1, isBusy: false, ...rest, good: { ...PREVIEW_GOOD, ...good } };
  sendPreview("open", {});
  sendPreview("show", previewView);
  sendPreview("anchor", { x, y: floor + 0.1, itemX: x, itemY: y, ringY: y + 0.09 });
}

if (!inGame) loadPreview();
