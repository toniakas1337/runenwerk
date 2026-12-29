// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const PREVIEW_TEXTS = "../locales/de.json";
const PREVIEW_REPLY_MS = 200;
const PREVIEW_HOUR_MS = 3600000;
const PREVIEW_WISHES = location.hash.slice(1).split(",");
const PREVIEW_LETTERS = [
  [9, "howler", "Corwin Ashdown", 0.2, false, false, false],
  [8, "letter", "Tamsin Fairweather", 1, false, false, false],
  [7, "letter", "Bartholomew Featherstonehaugh-Wynne", 5, true, true, false],
  [6, "letter", "Isolde Dunmore", 26, true, false, true],
  [5, "howler", "Corwin Ashdown", 50, true, false, false],
  [4, "letter", "Hugo Crowhurst", 74, true, false, false],
  [3, "letter", "Ada Birkenhain", 120, true, false, false],
  [2, "letter", "Barnaby Thistlewood", 170, true, false, false],
  [1, "letter", "Tamsin Fairweather", 200, true, true, false],
];

let previewSamples = {};
let previewState = null;
let previewReview = null;

function fire(name, data) {
  setTimeout(() => window.dispatchEvent(new CustomEvent(name, { detail: data })), PREVIEW_REPLY_MS);
}

function previewLetter([id, kind, from, hours, isRead, isKept, isReported]) {
  return { id, kind, from, at: Date.now() - hours * PREVIEW_HOUR_MS, isRead, isKept, isReported, isBlocked: false };
}

function previewText({ id, kind }) {
  if (kind === "howler") return previewSamples.howler;
  return id % 2 ? previewSamples.letter : previewSamples.short;
}

function buildPreviewState() {
  const isEmpty = PREVIEW_WISHES.includes("empty");
  return {
    name: "Elspeth Marlowe",
    cash: 43,
    canReview: !isEmpty,
    letters: isEmpty ? [] : PREVIEW_LETTERS.map(previewLetter),
    flying: isEmpty ? [] : [{ kind: "letter", to: "Hugo Crowhurst", remaining: 170000 }, { kind: "howler", to: "Bartholomew Featherstonehaugh-Wynne", remaining: 0 }],
    blocks: isEmpty ? [] : [{ id: 44, name: "Jasper Eschenbach" }],
    postage: { letter: 1, howler: 15 },
    length: { letter: 1200, howler: 160 },
    capacity: 40,
  };
}

function buildPreviewReview() {
  const now = Date.now();
  return {
    days: [1, 7, 30],
    reports: [
      { id: 1, kind: "letter", from: "Jasper Eschenbach", to: "Ada Birkenhain", text: previewSamples.bad, sentAt: now - 3 * PREVIEW_HOUR_MS, reportedAt: now - PREVIEW_HOUR_MS, earlier: 1 },
      { id: 2, kind: "howler", from: "Corwin Ashdown", to: "Elspeth Marlowe", text: previewSamples.howler, sentAt: now - 5 * PREVIEW_HOUR_MS, reportedAt: now - 2 * PREVIEW_HOUR_MS, earlier: 0 },
    ],
    suspensions: [{ account: 5, name: "Hugo Crowhurst", until: now + 90 * PREVIEW_HOUR_MS }],
  };
}

function playPreview(name, data) {
  if (name === "read") fire("rw-post:letter", { id: data.id, text: previewText(previewState.letters.find((letter) => letter.id === data.id)) });
  else if (name === "review") fire("rw-post:reports", previewReview);
  else if (name === "write") fire("rw-post:sent", { message: previewSamples.sent });
  else fire("rw-post:state", previewState);
}

async function startPreview() {
  const tree = await (await fetch(PREVIEW_TEXTS)).json();
  previewSamples = { ...tree.preview, sent: fillText(tree.sent.letter.other, { count: 4, name: "Hugo Crowhurst" }) };
  previewState = buildPreviewState();
  previewReview = buildPreviewReview();
  document.documentElement.className = PREVIEW_WISHES.includes("bright") ? "backdrop bright" : "backdrop";
  openPost({ ...previewState, locale: textCode, texts: textTable });
}

if (!inGame) loadPreviewTexts(PREVIEW_TEXTS).then(startPreview);
