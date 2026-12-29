// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { longBooks: rules } = require("./config.js");
const { Locale } = require("./base.js");
const Books = require("./books.js");
const Catalogue = require("./catalogue.js");
const Chapters = require("./chapters.js");
const Records = require("./records.js");
const Shelves = require("./shelves.js");

const School = Core.service("school", ["year", "teaches"]);

const LEAFLET = "leaflet:";
const CLASSES = 7;

function kindsAt(shelfId) {
  const shelf = Shelves.get(shelfId);
  if (shelf?.kind !== "open") return [];
  return Books.kindEntries().filter((entry) => shelf.books.includes(entry)).map((entry) => entry.slice(Books.KIND_ENTRY.length));
}

function leafletOf(id) {
  const own = id.startsWith(LEAFLET) ? Catalogue.get(id.slice(LEAFLET.length)) : null;
  return own?.kind === "open" ? own : null;
}

function chapterOf(id, index) {
  const leaflet = leafletOf(id);
  if (!leaflet) return Books.chapterOf(id, index);
  return index === 0 ? { title: Catalogue.titleOf(leaflet.id), text: Catalogue.pagesOf(leaflet.id), questions: [] } : null;
}

function describeLeaflet(id, records) {
  const title = Catalogue.titleOf(id);
  const isDone = records.some((row) => row.book === id && row.status === "done");
  return { id: `${LEAFLET}${id}`, kind: "leaflet", subject: null, year: null, title, author: "", about: Catalogue.aboutOf(id), chapters: [{ title, questions: 0 }], read: isDone ? [0] : [], mark: null, isHere: true };
}

function describe(book, { read, marks }, isHere) {
  return { ...Books.describe(book), read: read.get(book.id) ?? [], mark: marks.get(book.id) ?? null, isHere };
}

async function yearOf(characterId) {
  const year = Core.has("school") ? await School.year(characterId) : null;
  return Number.isInteger(year) && year >= 1 && year <= CLASSES ? year : null;
}

async function teaching(characterId) {
  if (!Core.has("school")) return [];
  const subjects = [...new Set(Books.list({ kind: "textbook" }).map(({ subject }) => subject))];
  const answers = await Promise.all(subjects.map((subject) => School.teaches(characterId, subject)));
  return subjects.filter((subject, index) => answers[index] === true);
}

async function schoolBooks(characterId) {
  const [year, subjects] = await Promise.all([yearOf(characterId), teaching(characterId)]);
  const isOwn = (book) => year !== null && (rules.schoolBooks === "upTo" ? book.year <= year : book.year === year);
  return Books.list({ kind: "textbook" }).filter((book) => (rules.schoolBooks !== "off" && isOwn(book)) || subjects.includes(book.subject));
}

async function atShelf(characterId, shelfId) {
  const shelf = Shelves.demand(shelfId);
  const [progress, records, year] = await Promise.all([Chapters.of(characterId), Records.of(characterId), yearOf(characterId)]);
  const leaflets = shelf.books.filter((id) => Catalogue.get(id)?.kind === "open").map((id) => describeLeaflet(id, records));
  const books = kindsAt(shelfId).flatMap((kind) => Books.list({ kind })).map((book) => describe(book, progress, true));
  return { title: shelf.title, source: "shelf", year, books: [...books, ...leaflets] };
}

async function own(characterId) {
  const [progress, records, year, mine] = await Promise.all([Chapters.of(characterId), Records.of(characterId), yearOf(characterId), schoolBooks(characterId)]);
  const ids = mine.map(({ id }) => id);
  const begun = Books.list().filter((book) => !ids.includes(book.id) && (progress.read.has(book.id) || progress.marks.has(book.id)));
  const leaflets = records.filter((row) => row.kind === "open" && Catalogue.known(row.book)).map((row) => ({ ...describeLeaflet(row.book, records), isHere: false }));
  const nights = records.filter((row) => row.kind === "forbidden" && Catalogue.known(row.book)).map((row) => ({
    id: row.book,
    title: Catalogue.titleOf(row.book),
    about: Catalogue.aboutOf(row.book),
    status: row.status,
    sittings: row.sittings,
    needed: Catalogue.known(row.book).sittings,
  }));
  return {
    title: Locale.text("books.own"),
    source: "own",
    year,
    books: [...mine.map((book) => describe(book, progress, true)), ...begun.map((book) => describe(book, progress, false)), ...leaflets],
    nights,
  };
}

async function single(characterId, bookId) {
  const book = Books.openOne(bookId);
  if (!book) return null;
  return { title: Books.describe(book).title, source: "task", year: await yearOf(characterId), books: [describe(book, await Chapters.of(characterId), true)] };
}

module.exports = { kindsAt, leafletOf, chapterOf, atShelf, own, single };
