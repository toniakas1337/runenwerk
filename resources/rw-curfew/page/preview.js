// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const PREVIEW_VARIANT = window.location.hash.slice(1) || "student";
const PREVIEW_MINUTE_MS = 60000;
const PREVIEW_CATCHERS = [["Elspeth Marlowe", "Lehrkraft"], ["Tamsin Fairweather", "Vertrauensschüler"], ["Barnaby Thistlewood", "Hausmeister"]];
const PREVIEW_STUDENTS = ["Corwin Ashdown", "Ottilie Penhallow", "Wilhelmina Persephone Aurelia von Quillfeather-Stonebridge", "Jasper Norwood"];
const PREVIEW_AGO = [6, 1480, 4300, 8700, 15900, 24100, 31000, 40200, 52000];

function previewEntries(amount, gap = 1) {
  return PREVIEW_AGO.slice(0, amount).map((ago, id) => {
    const [catcher, role] = PREVIEW_CATCHERS[id % PREVIEW_CATCHERS.length];
    return { id, name: PREVIEW_STUDENTS[id % PREVIEW_STUDENTS.length], catcher, role, points: [15, 15, 0, 10, 5][id % 5], at: Date.now() - (ago / gap) * PREVIEW_MINUTE_MS };
  });
}

function previewSheet(id, name, house, amount) {
  const entries = previewEntries(amount);
  return { id, name, house, count: amount, points: entries.reduce((sum, entry) => sum + entry.points, 0), isYear: true, days: 30, entries };
}

function buildPreview(variant) {
  const isCatcher = ["catcher", "alone"].includes(variant);
  const isEmpty = ["empty", "alone"].includes(variant);
  return {
    isOn: variant !== "empty",
    hours: { start: "22:00", end: "06:00", from: 1320, to: 360 },
    clock: { minute: variant === "empty" ? 845 : 1420, perSecond: 1 },
    isCatcher,
    own: previewSheet(1, isCatcher ? "Elspeth Marlowe" : "Corwin Ashdown", isCatcher ? "ravenclaw" : "slytherin", isEmpty || isCatcher ? 0 : PREVIEW_AGO.length),
    tonight: isEmpty ? [] : previewEntries(4, 1000),
    nearby: isEmpty ? [] : PREVIEW_STUDENTS.slice(0, 3).map((name, id) => ({ id, name })),
    metres: 4,
  };
}

function sendPreview(name, detail) {
  window.dispatchEvent(new CustomEvent(name, { detail }));
}

function playPreview(name, { characterId }) {
  if (name === "close") sendPreview("rw-curfew:close", {});
  else sendPreview("rw-curfew:sheet", { sheet: previewSheet(characterId, PREVIEW_STUDENTS[characterId], "hufflepuff", characterId), nearby: buildPreview("catcher").nearby });
}

function startPreview() {
  document.body.style.background = "linear-gradient(160deg, #26303a, #12181c 55%, #3a3024)";
  sendPreview("rw-curfew:open", { locale: textCode, texts: textTable, view: buildPreview(PREVIEW_VARIANT) });
}

if (!inGame) loadPreviewTexts("../locales/de.json").then(startPreview);
