// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const fs = require("node:fs");
const path = require("node:path");
const { RESOURCE, longBooks: rules } = require("./config.js");
const { Locale } = require("./base.js");
const { KINDS, readBook } = require("./bookfile.js");

const FOLDER = path.join(process.cwd(), "resources", RESOURCE, "books");
const FILE = /^(.+)\.json$/;
const SPACE = /\s+/;
const MINUTE_MS = 60000;

const KIND_ENTRY = "kind:";

const books = new Map();

function language(book) {
  return Locale.code.startsWith("de") ? book.de : (book.en ?? book.de);
}

function readFile(name) {
  const file = path.join(FOLDER, `${name}.json`);
  return readBook(JSON.parse(fs.readFileSync(file, "utf8").replace(/^\uFEFF/, "")), name);
}

function load() {
  books.clear();
  if (!fs.existsSync(FOLDER)) return;
  for (const file of fs.readdirSync(FOLDER).sort()) {
    const name = FILE.exec(file)?.[1];
    if (!name) continue;
    try {
      const book = readFile(name);
      books.set(book.id, book);
    } catch (err) {
      console.error(`[${RESOURCE}] The book file ${file} is not usable and stays out: ${err.message}`);
    }
  }
}

function get(id) {
  return books.get(id) ?? null;
}

function openOne(id) {
  const book = get(id);
  return book?.shelf === "open" ? book : null;
}

function order(a, b) {
  return KINDS.indexOf(a.kind) - KINDS.indexOf(b.kind) || (a.year ?? 0) - (b.year ?? 0) || language(a).title.localeCompare(language(b).title, Locale.code);
}

function list({ kind, subject, year, hasQuestions } = {}) {
  return [...books.values()]
    .filter((book) => book.shelf === "open")
    .filter((book) => (!kind || book.kind === kind) && (!subject || book.subject === subject) && (!year || book.year === year))
    .filter((book) => !hasQuestions || book.de.chapters.some(({ questions }) => questions.length > 0))
    .sort(order);
}

function describe(book) {
  const { title, author, about, chapters } = language(book);
  return {
    id: book.id,
    kind: book.kind,
    subject: book.subject,
    year: book.year,
    title,
    author,
    about,
    chapters: chapters.map((chapter) => ({ title: chapter.title, questions: chapter.questions.length })),
  };
}

function chapterOf(id, index) {
  const book = get(id);
  return book ? (language(book).chapters[index] ?? null) : null;
}

function kindEntries() {
  return KINDS.filter((kind) => list({ kind }).length > 0).map((kind) => `${KIND_ENTRY}${kind}`);
}

function isKindEntry(id) {
  return kindEntries().includes(id);
}

function leastMs(chapter) {
  const words = chapter.text.reduce((sum, paragraph) => sum + paragraph.split(SPACE).length, 0);
  return Math.max(rules.leastMs, (words / rules.wordsPerMinute) * MINUTE_MS);
}

function questions(id, index) {
  return (chapterOf(id, index)?.questions ?? []).map(({ ask, answers }) => ({ ask, answers: [...answers] }));
}

function check(id, index, picks) {
  const asked = chapterOf(id, index)?.questions ?? [];
  return asked.map(({ right }, place) => Array.isArray(picks) && picks[place] === right);
}

module.exports = { KIND_ENTRY, load, get, openOne, list, describe, kindEntries, isKindEntry, chapterOf, leastMs, questions, check, count: () => books.size };
