// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const { shelves } = require("./config.js");

const tables = new Map();

function on(shelfId) {
  return tables.get(shelfId) ?? new Map();
}

function put(shelfId, book, entry) {
  tables.set(shelfId, new Map([...on(shelfId), [book, entry]]));
}

function take(shelfId, book, playerId) {
  put(shelfId, book, { readerId: playerId, until: Infinity });
}

function putBack(shelfId, book) {
  tables.set(shelfId, new Map([...on(shelfId)].filter(([id]) => id !== book)));
}

function leave(shelfId, book) {
  put(shelfId, book, { readerId: null, until: Date.now() + shelves.lyingMs });
}

function readerOf(shelfId, book) {
  return on(shelfId).get(book)?.readerId ?? null;
}

function list(shelfId) {
  const now = Date.now();
  return [...on(shelfId)]
    .filter(([, entry]) => entry.until > now)
    .map(([book, entry]) => ({ book, isRead: entry.readerId !== null }));
}

module.exports = { take, putBack, leave, readerOf, list, forget: (shelfId) => tables.delete(shelfId) };
