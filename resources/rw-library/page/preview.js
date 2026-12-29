// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const PREVIEW_TEXTS = "../locales/de.json";
const PREVIEW_KIT_TEXTS = "../../rw-core/locales/de.json";
const PREVIEW_VARIANT = window.location.hash.slice(1) || "shelf";
const PREVIEW_OPEN = ["dittany", "horklump", "houses", "staircases", "duelling", "owls"];
const PREVIEW_FORBIDDEN = [["register", 1, 2], ["cutting", 1, 2], ["blasting", 2, 3], ["shattering", 2, 3], ["cursedfire", 3, 4], ["puppets", 4, 6], ["torment", 4, 6], ["lastlight", 4, 6], ["silence", 1, 2], ["confusion", 2, 3], ["ropes", 2, 3], ["forgetting", 3, 4]];
const PREVIEW_BEATS = {
  resist: { kind: "resist", index: 0, holdMs: 2500, windowMs: 7000 },
  whisper: { kind: "whisper", index: 1, runes: [0, 3, 5, 2], showMs: 750, windowMs: 11000 },
  snap: { kind: "snap", index: 2, at: 2000, spreadMs: 300, windowMs: 2700 },
};

let previewReading = {};
let previewLocale = {};

function previewBook(id, step = 0, needed = 1, sittings = 0) {
  const { title, about } = previewLocale.books[id];
  const isDone = sittings >= needed;
  return { id, title, about, step, needed, sittings, isDone, status: isDone ? "done" : sittings ? "reading" : "new", kind: step ? "forbidden" : "open", isSpell: step > 0 && id !== "register", reason: "" };
}

function previewPages(id) {
  return Object.entries(previewLocale.books[id]).filter(([key]) => key.startsWith("page")).map(([, text]) => text);
}

function previewOpenShelf() {
  const books = PREVIEW_OPEN.map((id, index) => previewBook(id, 0, 1, index === 1 ? 1 : 0));
  return { mode: "shelf", title: "Kräuter und Hausgeschichte", kind: "open", isChained: false, lying: [], books };
}

function previewForbiddenShelf(isChained) {
  const books = PREVIEW_FORBIDDEN.map(([id, step, needed], index) => ({
    ...previewBook(id, step, needed, index === 0 ? 2 : index === 1 ? 1 : 0),
    reason: isChained ? previewLocale.reading.chained : step > 1 ? previewLocale.reading.tooDark : "",
  }));
  return { mode: "shelf", title: "Verbotene Abteilung, hinteres Regal", kind: "forbidden", isChained, lying: isChained ? [] : [{ title: previewLocale.books.blasting.title, isRead: false }], books };
}

function previewSitting(id = "cursedfire") {
  return { mode: "sitting", ...previewBook(id, 3, 4, 1), text: previewPages(id)[1], beats: 5, maxMisses: 1 };
}

function previewStaff(amount) {
  const shelves = Array.from({ length: amount }, (_, index) => ({
    id: index + 1,
    title: index % 2 ? `Verbotene Abteilung, Regal ${index + 1}` : `Lesesaal, Regal ${index + 1}`,
    kind: index % 2 ? "forbidden" : "open",
    area: "HOG_Library_Restricted_Section_Main",
    books: index % 2 ? ["register", "cutting"] : ["dittany"],
  }));
  const readers = shelves.map(({ id }) => ({
    characterId: id, name: id % 2 ? "Mathilda Ackerley" : "Bartholomäus Featherstonehaugh", book: "cutting", title: previewLocale.books.cutting.title,
    status: ["reading", "done", "taken"][id % 3], sittings: 1, needed: 2, lastAt: Date.now() - id * 7200000,
  }));
  const catalogue = [...PREVIEW_OPEN.map((id) => previewBook(id)), ...PREVIEW_FORBIDDEN.map(([id, step, needed]) => previewBook(id, step, needed))];
  return { mode: "staff", maySet: true, mayTrace: true, maxBooks: 16, shelves, catalogue, readers };
}

const PREVIEWS = {
  shelf: previewOpenShelf,
  night: () => previewForbiddenShelf(false),
  day: () => previewForbiddenShelf(true),
  empty: () => ({ ...previewOpenShelf(), books: [] }),
  book: () => ({ mode: "book", ...previewBook("dittany"), pages: previewPages("dittany"), leastMs: 3000 }),
  calm: () => previewSitting(),
  resist: () => previewSitting(),
  whisper: () => previewSitting(),
  snap: () => previewSitting(),
  passed: () => previewSitting(),
  failed: () => previewSitting(),
  list: () => ({ mode: "list", books: [previewBook("register", 1, 2, 2), previewBook("cutting", 1, 2, 1), previewBook("silence", 1, 2, 2), ...PREVIEW_OPEN.map((id) => previewBook(id, 0, 1, 1))] }),
  nolist: () => ({ mode: "list", books: [] }),
  staff: () => previewStaff(7),
  readers: () => previewStaff(9),
  newstaff: () => previewStaff(0),
};

function sendPreview(what, detail) {
  window.dispatchEvent(new CustomEvent(`rw-library:${what}`, { detail }));
}

function playPreview(data) {
  if (data.action === "toggle") {
    const shelves = previewReading.shelves.map((shelf) => {
      if (shelf.id !== data.id) return shelf;
      return { ...shelf, books: shelf.books.includes(data.book) ? shelf.books.filter((id) => id !== data.book) : [...shelf.books, data.book] };
    });
    previewReading = { ...previewReading, shelves };
  }
  window.setTimeout(() => {
    if (data.action === "read") sendPreview("open", { locale: textCode, texts: textTable, view: previewSitting(data.book) });
    else sendPreview("state", { view: previewReading });
    sendPreview("settled", {});
  }, 60);
}

function judgePreview(index) {
  sendPreview("verdict", { index, hasPassed: true, misses: 0, maxMisses: 1 });
}

function endPreview(outcome) {
  const title = previewLocale.books.cursedfire.title;
  const text = outcome === "failed" ? previewLocale.reading.failed : previewLocale.reading.passed.other;
  sendPreview("ended", { outcome, title, text: fillText(text, { title, count: 2 }) });
}

function startPreview() {
  document.body.style.background = "linear-gradient(160deg, #5d6a5f, #2f3a36 55%, #74644f)";
  previewReading = PREVIEWS[PREVIEW_VARIANT]();
  sendPreview("open", { locale: textCode, texts: textTable, view: previewReading });
  if (PREVIEW_BEATS[PREVIEW_VARIANT]) window.setTimeout(() => sendPreview("beat", PREVIEW_BEATS[PREVIEW_VARIANT]), 700);
  if (["passed", "failed"].includes(PREVIEW_VARIANT)) window.setTimeout(() => endPreview(PREVIEW_VARIANT), 700);
  if (PREVIEW_VARIANT === "readers") turnTo("readers");
}

async function loadPreview() {
  previewLocale = await (await fetch(PREVIEW_TEXTS)).json();
  await loadPreviewTexts(PREVIEW_KIT_TEXTS);
  const kit = textTable;
  await loadPreviewTexts(PREVIEW_TEXTS);
  setTexts(textCode, { ...kit, ...textTable });
  startPreview();
}

if (!inGame) loadPreview();
