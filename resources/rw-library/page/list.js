// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const KIND_ORDER = ["textbook", "history", "reference", "story", "leaflet", "begun", "nights"];

let stock = null;
let shownKind = "";
let shownClass = 0;
let chosenBook = "";

function sectionOf(entry) {
  return entry.isHere ? entry.kind : "begun";
}

function booksIn(kind) {
  return stock.books.filter((entry) => sectionOf(entry) === kind);
}

function sectionsHere() {
  return KIND_ORDER.filter((kind) => (kind === "nights" ? stock.nights?.length > 0 : booksIn(kind).length > 0));
}

function bookById(id) {
  return stock.books.find((entry) => entry.id === id) ?? null;
}

function subjectLine({ subject, year, author }) {
  return subject ? t("books.subjectAndClass", { subject: t(`books.subjects.${subject}`), year }) : author;
}

function progressOf({ read, chapters }) {
  if (read.length >= chapters.length) return t("books.whole");
  return read.length ? t("books.part", { done: read.length, count: chapters.length }) : "";
}

function classesIn(kind) {
  return kind === "textbook" ? [...new Set(booksIn(kind).map(({ year }) => year))].sort() : [];
}

function showClasses(kind) {
  const classes = classesIn(kind);
  byId("classes").hidden = classes.length < 2;
  if (!classes.includes(shownClass)) shownClass = classes.includes(stock.year) ? stock.year : (classes[0] ?? 0);
  byId("classes").replaceChildren(...classes.map((year) => {
    const pick = buildSlipButton("button quiet", t("books.class", { year }), () => {
      shownClass = year;
      chosenBook = "";
      showList(kind);
    });
    pick.setAttribute("aria-pressed", String(year === shownClass));
    return pick;
  }));
}

function buildTitle(entry) {
  return buildEntry({ id: entry.id, name: entry.title, remark: subjectLine(entry), value: progressOf(entry), isCurrent: entry.id === chosenBook }, () => {
    chosenBook = entry.id;
    showList(shownKind);
  });
}

function buildNight({ title, about, status, sittings, needed }) {
  return buildLine({ name: title, remark: about, value: status === "done" ? t("shelf.done") : t("shelf.progress", { done: sittings, needed }) });
}

function buildChapterEntry(entry, chapter, index) {
  const isMarked = entry.mark?.chapter === index;
  const button = buildEntry({ id: `chapter-${index}`, front: index + 1, name: chapter.title, remark: isMarked ? t("books.mark") : "", value: entry.read.includes(index) ? t("books.read") : "" }, () =>
    openChapter(entry.id, index, isMarked ? entry.mark.leaf : 0),
  );
  button.disabled = !entry.isHere;
  return button;
}

function startOf({ mark, read, chapters }) {
  if (mark) return mark;
  const next = chapters.findIndex((chapter, index) => !read.includes(index));
  return { chapter: Math.max(0, next), leaf: 0 };
}

function showChosen() {
  const entry = shownKind === "nights" ? null : bookById(chosenBook);
  byId("chosen").hidden = !entry;
  byId("nothing-chosen").hidden = Boolean(entry);
  if (!entry) return;
  const isBegun = Boolean(entry.mark) || entry.read.length > 0;
  writePageHead(byId("chosen-head"), entry.title, [entry.author, entry.subject ? subjectLine(entry) : ""].filter(Boolean).join(", "));
  byId("chosen-about").textContent = entry.about;
  refill(byId("chapters"), entry.chapters.length > 1 ? entry.chapters.map((chapter, index) => buildChapterEntry(entry, chapter, index)) : []);
  byId("chosen-place").textContent = entry.isHere ? "" : t("books.atShelf");
  byId("chosen-actions").hidden = !entry.isHere;
  byId("open-book").textContent = t(isBegun ? "books.goOn" : "books.open");
}

function showList(kind) {
  const sections = sectionsHere();
  shownKind = sections.includes(kind) ? kind : (sections[0] ?? "");
  showClasses(shownKind);
  const entries = booksIn(shownKind).filter(({ year }) => shownKind !== "textbook" || year === shownClass);
  if (!entries.some(({ id }) => id === chosenBook)) chosenBook = entries[0]?.id ?? "";
  writePageHead(byId("list-head"), stock.title, shownKind ? t(`books.about.${shownKind}`) : t("books.none"));
  refill(byId("titles"), shownKind === "nights" ? stock.nights.map(buildNight) : entries.map(buildTitle));
  showChosen();
}

function chooseBook(id) {
  const entry = bookById(id);
  if (!entry) return;
  chosenBook = id;
  shownClass = entry.year ?? shownClass;
  shownKind = sectionOf(entry);
}

function noteRead({ book: id, read }) {
  stock = { ...stock, books: stock.books.map((entry) => (entry.id === id ? { ...entry, read } : entry)) };
}

function noteMark(id, mark) {
  stock = { ...stock, books: stock.books.map((entry) => (entry.id === id && entry.kind !== "leaflet" ? { ...entry, mark } : entry)) };
}

byId("nothing-chosen").append(buildPageSigil(2));
walkByArrows(byId("titles"), ".entry");
walkByArrows(byId("chapters"), ".entry");
byId("open-book").addEventListener("click", () => {
  const entry = bookById(chosenBook);
  if (!entry) return;
  const { chapter, leaf } = startOf(entry);
  openChapter(entry.id, chapter, leaf);
});
