// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { permissions, reading: rules, steps, trial, shelves: settings } = require("./config.js");
const { Locale } = require("./base.js");
const Books = require("./books.js");
const Catalogue = require("./catalogue.js");
const Lying = require("./lying.js");
const Night = require("./night.js");
const Progress = require("./progress.js");
const Records = require("./records.js");
const Shelves = require("./shelves.js");

const Permissions = Core.service("permissions", ["can"]);

async function may(player, what) {
  return Core.has("permissions") && (await Permissions.can(player, permissions[what])) === true;
}

function describe(book) {
  return { id: book.id, title: Catalogue.titleOf(book.id), about: Catalogue.aboutOf(book.id), kind: book.kind, step: book.step, needed: book.sittings, isSpell: Boolean(book.spell) };
}

function describeKind(entry) {
  return { id: entry, title: Locale.text(`books.all.${entry.slice(Books.KIND_ENTRY.length)}`), about: "", kind: "open", step: 0, needed: 1, isSpell: false };
}

function describeProgress(own) {
  return { ...describe(own.book), sittings: own.sittings, status: own.status, isDone: own.isDone };
}

function lyingAt(shelfId) {
  return Lying.list(shelfId).map(({ book, isRead }) => ({ title: Catalogue.titleOf(book), isRead }));
}

async function shelf(player, character, { shelfId }) {
  const { title, kind, books } = Shelves.demand(shelfId);
  const progress = await Progress.read(character.id);
  const here = books.map(Catalogue.get).filter((book) => book?.kind === kind);
  return {
    title,
    kind,
    isChained: kind === "forbidden" && !Night.isOn(),
    lying: lyingAt(shelfId),
    books: here.map((book) => ({
      ...describeProgress(progress.entries.get(book.id)),
      reason: kind === "forbidden" ? Progress.blocks(progress, character.id, book) : "",
    })),
  };
}

async function book(player, character, view) {
  const own = (await Progress.read(character.id)).entries.get(view.book);
  return { ...describeProgress(own), pages: Catalogue.pagesOf(view.book), leastMs: own.isDone ? 0 : Math.max(0, view.openedAt + rules.plainMs - Date.now()) };
}

async function sitting(player, character, view) {
  const own = (await Progress.read(character.id)).entries.get(view.book);
  const pages = Catalogue.pagesOf(view.book);
  const { beats } = steps[own.book.step];
  return { ...describeProgress(own), text: pages[own.sittings % Math.max(1, pages.length)] ?? "", beats, maxMisses: trial.maxMisses };
}

async function list(player, character) {
  const { entries } = await Progress.read(character.id);
  const begun = [...entries.values()].filter((own) => own.status !== "new");
  return { books: begun.sort((a, b) => a.book.step - b.book.step).map(describeProgress) };
}

function describeReader({ characterId, name, book: id, status, sittings, lastAt }) {
  return { characterId, name: name || Locale.text("traces.unknown"), book: id, title: Catalogue.titleOf(id), status, sittings, needed: Catalogue.known(id)?.sittings ?? sittings, lastAt };
}

async function staff(player) {
  const [maySet, mayTrace] = await Promise.all([may(player, "shelves"), may(player, "traces")]);
  return {
    maySet,
    mayTrace,
    maxBooks: settings.maxBooks,
    shelves: maySet ? Shelves.all().map(({ id, title, kind, books, place }) => ({ id, title, kind, area: place.area, books: books.filter((entry) => Catalogue.get(entry) || Books.isKindEntry(entry)) })) : [],
    catalogue: maySet ? [...Books.kindEntries().map(describeKind), ...Catalogue.offered().map(describe)] : [],
    readers: mayTrace ? (await Records.readers()).map(describeReader) : [],
  };
}

const VIEWS = { shelf, book, sitting, list, staff };

async function read(player, character, view) {
  return { mode: view.mode, ...(await VIEWS[view.mode](player, character, view)) };
}

module.exports = { may, read, codes: () => ({ locale: Locale.code, texts: Locale.table("page.") }) };
