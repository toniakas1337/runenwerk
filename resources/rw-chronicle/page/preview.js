// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const PREVIEW_TEXTS = "../locales/de.json";
const PREVIEW_KIT_TEXTS = "../../rw-core/locales/de.json";
const PREVIEW_DAY_MS = 86400000;
const PREVIEW_ENTRIES = [
  ["arrival", 61], ["wand", 61], ["house", 60], ["learned", 57], ["points", 55], ["duel", 51], ["help", 50], ["note", 47],
  ["job", 40], ["pay", 33], ["learned", 26], ["combat", 19], ["note", 12], ["prefect", 6], ["school", 1],
];
const PREVIEW_PRIVATE = [7];
const PREVIEW_CHAPTER_DAYS = 56;
const PREVIEW_READERS = ["reader", "staff"];
const PREVIEW_REMOVERS = ["staff", "ownstaff"];
const PREVIEW_VARIANT = decodeURIComponent(window.location.hash.slice(1));

let previewView = null;

function previewEntries(isOwn, amount, age) {
  return Array.from({ length: amount }, (_, index) => {
    const pattern = index % PREVIEW_ENTRIES.length;
    const [kind, ago] = PREVIEW_ENTRIES[pattern];
    const cycle = Math.floor((amount - 1 - index) / PREVIEW_ENTRIES.length);
    return {
      id: age * 1000 + index,
      kind,
      at: Date.now() - (ago + (age + cycle) * PREVIEW_CHAPTER_DAYS) * PREVIEW_DAY_MS,
      isPublic: !PREVIEW_PRIVATE.includes(pattern),
      text: t(`preview.entries.e${pattern}`),
    };
  }).filter((entry) => isOwn || entry.isPublic);
}

function previewChapters(variant) {
  if (variant === "empty") return [];
  if (variant === "noschool") return [{ schoolYear: null, year: null, amount: 15 }];
  const past = [{ schoolYear: 0, year: null, amount: 3 }, { schoolYear: 1, year: 1, amount: 28 }];
  if (variant !== "long") return [...past, { schoolYear: 2, year: 2, amount: 15 }];
  const years = [2, 3, 4, 5, 6, 7, 8].map((year) => ({ schoolYear: year, year, amount: year === 8 ? 120 : 9 + year * 4 }));
  return [...past, ...years, { schoolYear: 9, year: null, amount: 1 }];
}

function previewNearby(variant) {
  if (["empty", "noschool", "nobody"].includes(variant)) return [];
  const all = ["other", "third", "long", "owner"].map((key, index) => ({ id: index + 2, name: t(`preview.${key}`) }));
  return variant === "long" ? all : all.slice(0, 2);
}

function openPreviewChapter(view, schoolYear) {
  const index = view.chapters.findIndex((chapter) => chapter.schoolYear === schoolYear);
  const chapter = view.chapters[index];
  const entries = chapter ? previewEntries(view.isOwn, chapter.amount, view.chapters.length - 1 - index) : [];
  return { ...view, chapter: chapter ? schoolYear : null, entries };
}

function previewMilestones(variant) {
  if (variant === "empty") return { year: null, hasGraduated: false, spells: 0, duels: 0, duelsWon: 0, days: 1 };
  if (variant === "long") return { year: 7, hasGraduated: true, spells: 48, duels: 1312, duelsWon: 1207, days: 486 };
  return { year: variant === "noschool" ? null : 2, hasGraduated: false, spells: 7, duels: 12, duelsWon: 8, days: 62 };
}

function buildPreview(variant, person = null) {
  const isOwn = !PREVIEW_READERS.includes(variant);
  const chapters = previewChapters(variant);
  const house = isOwn ? "ravenclaw" : "gryffindor";
  const ownName = t(variant === "long" ? "preview.long" : "preview.owner");
  const view = {
    owner: { id: isOwn ? 1 : person?.id ?? 2, name: isOwn ? ownName : person?.name ?? t("preview.other"), house: variant === "empty" ? null : house },
    isOwn,
    canRemove: PREVIEW_REMOVERS.includes(variant),
    milestones: previewMilestones(variant),
    chapters,
    nearby: isOwn ? previewNearby(variant) : [],
    metres: 4,
    notes: isOwn ? { left: variant === "tired" ? 0 : 2, perDay: 3, maxLength: 240, isPublic: false } : null,
  };
  return openPreviewChapter(view, chapters.at(-1)?.schoolYear ?? null);
}

function sendPreview(name, detail) {
  window.dispatchEvent(new CustomEvent(name, { detail }));
}

function ownPreviewVariant() {
  return PREVIEW_READERS.includes(PREVIEW_VARIANT) ? "own" : PREVIEW_VARIANT;
}

function previewAnswer({ action, characterId, id, isPublic, schoolYear, text }) {
  const { entries, chapters, notes, nearby } = previewView;
  if (action === "read") return buildPreview("reader", nearby.find((person) => person.id === characterId));
  if (action === "own") return buildPreview(ownPreviewVariant());
  if (action === "turn") return schoolYear === previewView.chapter ? previewView : openPreviewChapter(previewView, schoolYear);
  if (action === "remove") return { ...previewView, entries: entries.filter((entry) => entry.id !== id) };
  if (action === "show") return { ...previewView, entries: entries.map((entry) => (entry.id === id ? { ...entry, isPublic } : entry)) };
  const last = openPreviewChapter(previewView, chapters.at(-1)?.schoolYear ?? null);
  const note = { id: Date.now(), kind: "note", at: Date.now(), isPublic, text };
  return { ...last, entries: [...last.entries, note], notes: { ...notes, left: notes.left - 1 } };
}

function playPreview(name, data) {
  if (name === "close") {
    sendPreview("rw-chronicle:close", {});
    return;
  }
  if (PREVIEW_VARIANT === "refused" && data.action === "read") {
    sendPreview("rw-chronicle:refusal", { text: t("preview.tooFar") });
    return;
  }
  previewView = previewAnswer(data);
  sendPreview("rw-chronicle:view", { action: data.action, text: "", view: previewView });
}

function startPreview() {
  document.body.style.background = "linear-gradient(160deg, #3d4a4f, #1f2a26 55%, #54442f)";
  previewView = buildPreview(PREVIEW_VARIANT);
  sendPreview("rw-chronicle:open", { locale: textCode, texts: textTable, view: previewView });
}

function loadPreviewKit() {
  return loadPreviewTexts(PREVIEW_KIT_TEXTS).then(() => textTable, () => ({}));
}

if (!inGame) {
  loadPreviewKit()
    .then((kit) => loadPreviewTexts(PREVIEW_TEXTS).then(() => setTexts(textCode, { ...kit, ...textTable })))
    .then(startPreview);
}
