// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const SAMPLE_TEXTS = "../locales/de.json";
const SAMPLE_KIT_TEXTS = "../../rw-core/locales/de.json";
const SAMPLE_ANSWER_MS = 150;
const [SAMPLE_VARIANT, SAMPLE_BOOK = "lantern-keeping", SAMPLE_CHAPTER = "0"] = window.location.hash.slice(1).split(",");
const SAMPLE_FILES = ["lantern-keeping"];

let sampleBooks = [];

function sampleEntry(raw, index) {
  const { title, author, about, chapters } = raw.de;
  return {
    id: raw.id,
    kind: raw.kind,
    subject: raw.subject ?? null,
    year: raw.year ?? null,
    title,
    author,
    about,
    read: chapters.map((chapter, place) => place).slice(0, Math.max(0, 3 - index)),
    chapters: chapters.map((chapter) => ({ title: chapter.title, questions: chapter.questions.length })),
    mark: index === 0 ? { chapter: 3, leaf: 1 } : null,
    isHere: true,
  };
}

function sampleOwn(entries) {
  const nights = [{ id: "cutting", title: t("preview.night"), about: t("preview.nightAbout"), status: "reading", sittings: 1, needed: 2 }];
  const mine = entries.filter(({ year, kind }) => year === 1 || kind !== "textbook");
  return { title: t("preview.own"), source: "own", year: 1, nights, books: mine.map((entry) => ({ ...entry, isHere: entry.kind === "textbook" })) };
}

function sampleStock() {
  const entries = sampleBooks.map(sampleEntry);
  if (SAMPLE_VARIANT === "task") return { title: "", source: "task", year: 1, books: entries.filter(({ id }) => id === SAMPLE_BOOK) };
  if (SAMPLE_VARIANT === "own") return sampleOwn(entries);
  return { title: t("preview.shelf"), source: "shelf", year: 1, books: entries };
}

function samplePage(id, index, leaf = 0) {
  const chapter = sampleBooks.find((raw) => raw.id === id).de.chapters[index];
  return { book: id, chapter: index, title: chapter.title, text: chapter.text, hasQuestions: true, leaf, leastMs: 1500, isRead: false };
}

function sendSample(name, detail) {
  window.dispatchEvent(new CustomEvent(`rw-library:books:${name}`, { detail }));
}

function playPreview(name, data) {
  if (name === "close") sendSample("close", {});
  if (data.action === "chapter") window.setTimeout(() => sendSample("state", { action: "chapter", page: samplePage(data.book, data.chapter, data.leaf) }), SAMPLE_ANSWER_MS);
  if (data.action === "read") sendSample("state", { action: "read", book: sheet.book, read: [...bookById(sheet.book).read, sheet.chapter] });
}

async function readSample(id) {
  const answer = await fetch(`../books/${id}.json`);
  return answer.ok ? answer.json() : null;
}

async function loadSamples() {
  document.body.classList.add("preview");
  await loadPreviewTexts(SAMPLE_KIT_TEXTS);
  const kit = textTable;
  await loadPreviewTexts(SAMPLE_TEXTS);
  setTexts(textCode, { ...kit, ...textTable });
  sampleBooks = (await Promise.all([...new Set([...SAMPLE_FILES, SAMPLE_BOOK])].map(readSample))).filter(Boolean);
  const isReading = ["read", "task"].includes(SAMPLE_VARIANT);
  sendSample("open", { locale: textCode, texts: textTable, list: sampleStock(), page: isReading ? samplePage(SAMPLE_BOOK, Number(SAMPLE_CHAPTER)) : null });
}

if (!inGame) loadSamples();
