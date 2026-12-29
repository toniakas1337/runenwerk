// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { RESOURCE } = require("./config.js");
const Books = require("./books.js");
const Chapters = require("./chapters.js");
const Reader = require("./reader.js");

function provide() {
  Core.provide(RESOURCE, "library", {
    books: (filter) => Books.list(filter).map(Books.describe),
    book: (id) => (Books.openOne(id) ? Books.describe(Books.openOne(id)) : null),
    isRead: (characterId, book, chapter) => Chapters.isRead(characterId, book, chapter),
    questions: (book, chapter) => Books.questions(book, chapter),
    check: (book, chapter, picks) => Books.check(book, chapter, picks),
    open: (player, book, chapter) => Reader.openTask(player, book, chapter),
  });
}

module.exports = { provide };
