// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { RESOURCE, reading: plainRules } = require("./config.js");
const { Locale, Refusal, report, safe, refuse, plays, send, inform, announce } = require("./base.js");
const Books = require("./books.js");
const Chapters = require("./chapters.js");
const Learning = require("./learning.js");
const Records = require("./records.js");
const Shelves = require("./shelves.js");
const Stock = require("./stock.js");
const Windows = require("./windows.js");

const Characters = Core.service("characters");

const DATA_MAX = 500;
const LEAF_MAX = 200;

const orders = Core.limiter({ amount: 30, windowMs: 5000 });
const busy = new Set();
const sessions = new Map();
const spent = new Map();

function limitKey(player) {
  return String(player.accountId || player.id);
}

function spentKey({ characterId, page }) {
  return `${characterId}:${page.book}:${page.chapter}`;
}

function timeOn(session) {
  return (spent.get(spentKey(session)) ?? 0) + Date.now() - session.page.since;
}

function leastFor(bookId, chapter) {
  return Stock.leafletOf(bookId) ? plainRules.plainMs : Books.leastMs(chapter);
}

function knownReads(session, bookId) {
  return session.reads.get(bookId) ?? [];
}

function change(player, session, changes) {
  const next = { ...session, ...changes };
  sessions.set(player.id, next);
  return next;
}

async function layAside(session) {
  const { page, characterId } = session;
  if (!page) return;
  if (!knownReads(session, page.book).includes(page.chapter)) spent.set(spentKey(session), timeOn(session));
  if (!Stock.leafletOf(page.book)) await Chapters.mark(characterId, page.book, { chapter: page.chapter, leaf: page.leaf });
}

async function open(player, character, list, start = null) {
  await leave(player);
  Windows.close(player);
  if (!plays(player, character.id)) return;
  const session = {
    characterId: character.id,
    source: list.source,
    shelfId: list.shelfId ?? null,
    books: list.books.filter(({ isHere }) => isHere).map(({ id }) => id),
    reads: new Map(list.books.map(({ id, read }) => [id, read])),
    page: null,
  };
  sessions.set(player.id, session);
  const page = start ? turnTo(player, session, start.book, start.chapter, start.leaf ?? 0) : null;
  send(player, "books:open", { locale: Locale.code, texts: Locale.table("page."), list, page });
}

function demandChapter(session, bookId, index) {
  if (!session.books.includes(bookId)) refuse("books.notHere");
  return Stock.chapterOf(bookId, index) ?? refuse("books.noChapter");
}

function turnTo(player, session, bookId, index, leaf) {
  const chapter = demandChapter(session, bookId, index);
  const isRead = knownReads(session, bookId).includes(index);
  const next = change(player, session, { page: { book: bookId, chapter: index, leaf, since: Date.now() } });
  const leastMs = isRead ? 0 : Math.max(0, leastFor(bookId, chapter) - timeOn(next));
  return { book: bookId, chapter: index, title: chapter.title, text: chapter.text, hasQuestions: chapter.questions.length > 0, leaf, leastMs, isRead };
}

async function openAtShelf(player, shelfId) {
  const character = Characters.active(player) ?? refuse("noCharacter");
  const list = await Stock.atShelf(character.id, shelfId);
  await open(player, character, { ...list, shelfId });
}

async function openOwn(player) {
  const character = Characters.active(player) ?? refuse("noCharacter");
  await open(player, character, await Stock.own(character.id));
}

async function openTask(player, bookId, index) {
  const character = Characters.active(player);
  const list = character ? await Stock.single(character.id, bookId) : null;
  if (!list || !Books.chapterOf(bookId, index)) return false;
  const { mark } = list.books[0];
  await open(player, character, list, { book: bookId, chapter: index, leaf: mark?.chapter === index ? mark.leaf : 0 });
  return true;
}

function readIndex(value, most) {
  return Number.isInteger(value) && value >= 0 && value <= most ? value : refuse("books.noChapter");
}

async function goToChapter(player, session, data) {
  const index = readIndex(data.chapter, LEAF_MAX);
  const leaf = readIndex(data.leaf ?? 0, LEAF_MAX);
  const bookId = String(data.book ?? "");
  demandChapter(session, bookId, index);
  const laidAside = layAside(session);
  const page = turnTo(player, session, bookId, index, leaf);
  const now = sessions.get(player.id);
  await laidAside;
  return sessions.get(player.id) === now ? { page } : null;
}

async function goToList(player, session) {
  const laidAside = layAside(session);
  change(player, session, { page: null });
  await laidAside;
  return null;
}

function noteLeaf(player, session, data) {
  if (session.page && Number.isInteger(data.leaf) && data.leaf >= 0 && data.leaf <= LEAF_MAX) change(player, session, { page: { ...session.page, leaf: data.leaf } });
  return null;
}

async function finishLeaflet(player, character, book) {
  if (await Records.finishPlain(character.id, book.id)) await Learning.finish(player, character, book);
}

async function finishChapter(character, page) {
  if (!(await Chapters.add(character.id, page.book, page.chapter))) return;
  const { id, kind, subject, year, chapters } = Books.describe(Books.get(page.book));
  announce("chapter", { characterId: character.id, book: id, chapter: page.chapter, kind, subject, year });
  if ((await Chapters.amount(character.id, id)) < chapters.length) return;
  announce("finished", { characterId: character.id, book: id, kind: "open", step: 0, spell: "" });
  console.info(`[${RESOURCE}] Character ${character.id} (${character.name}) has finished ${id}`);
}

async function markRead(player, session) {
  const { page } = session;
  const character = Characters.active(player);
  if (!page || !character || knownReads(session, page.book).includes(page.chapter)) return null;
  const leaflet = Stock.leafletOf(page.book);
  if (timeOn(session) < leastFor(page.book, Stock.chapterOf(page.book, page.chapter))) refuse("reading.tooQuick");
  await (leaflet ? finishLeaflet(player, character, leaflet) : finishChapter(character, page));
  spent.delete(spentKey(session));
  const reads = [...knownReads(session, page.book), page.chapter];
  const now = sessions.get(player.id);
  if (now) change(player, now, { reads: new Map([...now.reads, [page.book, reads]]) });
  return { book: page.book, read: reads };
}

const ACTIONS = { chapter: goToChapter, list: goToList, leaf: noteLeaf, read: markRead };

function readData(raw) {
  if (typeof raw !== "string" || raw.length > DATA_MAX) return null;
  try {
    const data = JSON.parse(raw);
    return data && typeof data === "object" ? data : null;
  } catch {
    return null;
  }
}

function explain(err) {
  if (err instanceof Refusal) return err.message;
  report(err);
  return Locale.text("failed");
}

async function serve(player, raw) {
  const data = readData(raw);
  const session = sessions.get(player.id);
  if (!data || !Object.hasOwn(ACTIONS, data.action)) return;
  if (!session || !plays(player, session.characterId)) {
    await close(player);
    return;
  }
  if (session.shelfId !== null && !Shelves.isAt(player, session.shelfId)) {
    await close(player);
    inform(player, Locale.text("shelves.left"), "warning");
    return;
  }
  if (busy.has(player.id) || !orders.allow(limitKey(player))) {
    if (data.action !== "leaf") send(player, "books:refusal", { text: Locale.text("tooFast") });
    return;
  }
  busy.add(player.id);
  try {
    const answer = await ACTIONS[data.action](player, session, data);
    if (sessions.has(player.id) && data.action !== "leaf") send(player, "books:state", { action: data.action, ...answer });
  } catch (err) {
    send(player, "books:refusal", { text: explain(err) });
  } finally {
    busy.delete(player.id);
  }
}

async function leave(player) {
  const session = player ? sessions.get(player.id) : null;
  if (!session) return;
  sessions.delete(player.id);
  try {
    await layAside(session);
  } finally {
    const { characterId, page, source } = session;
    announce("closed", { characterId, source, book: page?.book ?? null, chapter: page?.chapter ?? null });
  }
}

function close(player) {
  if (player && sessions.has(player.id)) send(player, "books:close");
  return leave(player);
}

function closeShelf(shelfId, except) {
  for (const { player } of Characters.sessions()) {
    if (player.id === except.id || sessions.get(player.id)?.shelfId !== shelfId) continue;
    close(player).catch(report);
    inform(player, Locale.text("shelves.gone"), "warning");
  }
}

function forget(characterId) {
  for (const key of spent.keys()) if (key.startsWith(`${characterId}:`)) spent.delete(key);
}

Events.onClient(`${RESOURCE}:books:do`, safe(serve));
Events.onClient(`${RESOURCE}:books:close`, safe((player) => leave(player)));

module.exports = { openAtShelf, openOwn, openTask, close, closeShelf, forget };
