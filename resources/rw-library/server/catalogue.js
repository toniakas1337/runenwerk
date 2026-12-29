// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const { books, hasUnforgivables, UNFORGIVABLE_STEP } = require("./config.js");
const { Locale } = require("./base.js");

const PAGE = /^page(\d+)$/;

const byId = new Map(books.map((book) => [book.id, book]));

function isLocked(book) {
  return book.step === UNFORGIVABLE_STEP && !hasUnforgivables;
}

function isOffered(book) {
  return book.isEnabled && !isLocked(book);
}

function known(id) {
  return byId.get(id) ?? null;
}

function get(id) {
  const book = known(id);
  return book && isOffered(book) ? book : null;
}

function offered(kind) {
  return books.filter((book) => isOffered(book) && (!kind || book.kind === kind));
}

function texts(id) {
  return Locale.table(`books.${id}.`);
}

function titleOf(id) {
  return known(id)?.name || texts(id).title || id;
}

function aboutOf(id) {
  return known(id)?.about || texts(id).about || "";
}

function pagesOf(id) {
  const own = known(id)?.pages ?? [];
  if (own.length) return own;
  return Object.entries(texts(id))
    .filter(([key]) => PAGE.test(key))
    .sort(([a], [b]) => Number(PAGE.exec(a)[1]) - Number(PAGE.exec(b)[1]))
    .map(([, text]) => text);
}

function stepBelow(step) {
  const lower = offered("forbidden").map((book) => book.step).filter((other) => other < step);
  return lower.length ? Math.max(...lower) : 0;
}

module.exports = { isLocked, known, get, offered, titleOf, aboutOf, pagesOf, stepBelow };
