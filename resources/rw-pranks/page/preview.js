// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const PREVIEW_VARIANT = window.location.hash.slice(1) || "bag";
const PREVIEW_MINUTE_MS = 60000;
const PREVIEW_NAMES = ["Corwin Ashdown", "Ottilie Penhallow", "Wilhelmina Persephone Aurelia von Quillfeather-Stonebridge", "Jasper Norwood", "Barnaby Thistlewood", "Tamsin Fairweather"];
const PREVIEW_OUTCOMES = ["open", "escaped", "caught", "quiet", "escaped", "left", "escaped", "caught", "escaped"];
let previewItems = {};
let previewDuty = { catcher: "Elspeth Marlowe", hasPlace: true, minutes: 2880, done: 0, cups: 3, seconds: 1 };

function previewGoods() {
  const kinds = ["thrown", "thrown", "aimed", "trap", "trap", "trap"];
  const prices = [6, 8, 10, 12, 14, 20];
  return Object.entries(previewItems)
    .filter(([, item]) => item.name)
    .map(([id, { name, text }], n) => ({ id, name, text, kind: kinds[n], price: prices[n], amount: [3, 1, 0, 2, 0, 1][n] }));
}

function previewEntry(outcome, n) {
  const isCaught = outcome === "caught";
  const fame = outcome === "escaped" ? 1 + (n % 4) : isCaught ? -2 : 0;
  return {
    id: n,
    good: previewGoods()[n % 6].name,
    victims: outcome === "quiet" ? 0 : 1 + (n % 3),
    outcome,
    fame,
    catcher: isCaught ? PREVIEW_NAMES[2] : "",
    role: isCaught ? "Vertrauensschüler" : "",
    points: 0,
    at: Date.now() - n * 700 * PREVIEW_MINUTE_MS,
  };
}

function previewBook(variant) {
  const isEmpty = variant === "empty";
  const ranks = [6, 5, 4, 4, 3, 3];
  return {
    mode: "book",
    name: PREVIEW_NAMES[0],
    house: "gryffindor",
    rank: isEmpty ? { number: 1, fame: 0, from: 0, next: 5 } : { number: 4, fame: 47, from: 30, next: 60 },
    summary: { fame: 47, escaped: isEmpty ? 0 : 21, caught: isEmpty ? 0 : 2, victims: 34, isYear: true, days: 90 },
    entries: isEmpty ? [] : PREVIEW_OUTCOMES.map(previewEntry),
    bag: isEmpty ? [] : previewGoods().filter((good) => good.amount),
    armed: isEmpty ? 0 : 1,
    fame: { fromRank: 3, showsNames: true, rows: isEmpty ? [] : PREVIEW_NAMES.map((name, n) => ({ name, rank: ranks[n], isSelf: n === 3 })) },
    detention: variant === "owed" ? previewDuty : null,
  };
}

function previewStaff() {
  const spots = [["shop", 4], ["detention", 128], ["quiet", null]].map(([kind, metres], id) => ({ id, kind, metres, area: "SUB_Hogsmeade_Interior" }));
  return { mode: "staff", spots, traps: 2, metres: 30 };
}

function buildPreview(variant) {
  if (variant === "shop") return { mode: "shop", goods: previewGoods(), cash: 13 };
  if (variant === "staff") return previewStaff();
  if (variant === "detention") return { mode: "detention", duty: previewDuty };
  return previewBook(variant);
}

function sendPreview(name, detail) {
  window.dispatchEvent(new CustomEvent(name, { detail }));
}

function playPreview({ action }) {
  if (action !== "polish") {
    sendPreview("rw-pranks:view", { view: buildPreview(current.mode), text: "" });
    return;
  }
  previewDuty = { ...previewDuty, done: previewDuty.done + 1 };
  if (previewDuty.done < previewDuty.cups) sendPreview("rw-pranks:view", { view: buildPreview("detention") });
  else sendPreview("rw-pranks:close", {});
}

async function startPreview() {
  previewItems = (await (await fetch("../locales/de.json")).json()).items;
  document.body.style.background = "linear-gradient(160deg, #26303a, #12181c 55%, #3a3024)";
  sendPreview("rw-pranks:open", { locale: textCode, texts: textTable, view: buildPreview(PREVIEW_VARIANT) });
  if (SHEETS[PREVIEW_VARIANT]) switchTab(PREVIEW_VARIANT);
}

if (!inGame) loadPreviewTexts("../locales/de.json").then(startPreview);
