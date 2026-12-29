// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const { steps, reading: rules } = require("./config.js");
const { Locale, Refusal, refuse, report, isConnected, plays, inform, announce } = require("./base.js");
const Catalogue = require("./catalogue.js");
const Learning = require("./learning.js");
const Lying = require("./lying.js");
const Noise = require("./noise.js");
const Progress = require("./progress.js");
const Records = require("./records.js");
const Shelves = require("./shelves.js");
const Trial = require("./trial.js");

let onOver = () => {};

function demandBook(shelf, id) {
  const book = shelf.books.includes(id) ? Catalogue.get(id) : null;
  return book?.kind === shelf.kind ? book : refuse("reading.noBook");
}

function readPlain(shelfId, book) {
  return { mode: "book", shelfId, book: book.id, openedAt: Date.now() };
}

async function describe(outcome, player, character, book) {
  const title = Catalogue.titleOf(book.id);
  if (outcome === "left") return { text: Locale.text("reading.left", { title }) };
  if (outcome === "failed") return { text: Locale.text("reading.failed", { title }) };
  const row = await Records.advance(character.id, book.id, book.sittings);
  if (row?.status !== "done") return { text: Locale.plural("reading.passed", Math.max(0, book.sittings - (row?.sittings ?? 0)), { title }) };
  await Learning.finish(player, character, book);
  return { text: Learning.textFor(book), isDone: true };
}

async function over(outcome, { player, character, shelf, book }) {
  try {
    if (outcome === "passed") Lying.putBack(shelf.id, book.id);
    else Lying.leave(shelf.id, book.id);
    if (outcome === "failed") Noise.make(player, shelf);
    const result = await describe(outcome, player, character, book);
    announce("sitting", { characterId: character.id, book: book.id, step: book.step, outcome });
    if (isConnected(player)) onOver(player, { outcome, title: Catalogue.titleOf(book.id), ...result });
  } catch (err) {
    report(err);
    onOver(player, { outcome: "left", title: Catalogue.titleOf(book.id), text: Locale.text("failed") });
  }
}

async function readForbidden(player, character, shelf, book) {
  const reason = Progress.blocks(await Progress.read(character.id), character.id, book);
  if (reason) throw new Refusal(reason);
  if (!Shelves.isAt(player, shelf.id) || !plays(player, character.id)) refuse("shelves.left");
  if (Lying.readerOf(shelf.id, book.id) !== null) refuse("reading.occupied");
  Lying.take(shelf.id, book.id, player.id);
  try {
    await Records.begin(character.id, book);
  } catch (err) {
    Lying.putBack(shelf.id, book.id);
    throw err;
  }
  Trial.begin({
    player,
    step: steps[book.step],
    isStillThere: () => plays(player, character.id) && Shelves.isAt(player, shelf.id),
    onEnd: (outcome) => over(outcome, { player, character, shelf, book }),
  });
  return { mode: "sitting", shelfId: shelf.id, book: book.id };
}

async function read(player, character, order, view) {
  const shelf = Shelves.demand(view.shelfId);
  const book = demandBook(shelf, String(order.book ?? ""));
  return book.kind === "open" ? readPlain(shelf.id, book) : readForbidden(player, character, shelf, book);
}

async function finishPlain(player, character, order, view) {
  if (Date.now() - view.openedAt < rules.plainMs) refuse("reading.tooQuick");
  const book = Catalogue.get(view.book) ?? refuse("reading.noBook");
  if (await Records.finishPlain(character.id, book.id)) {
    await Learning.finish(player, character, book);
    inform(player, Locale.text("reading.understood", { title: Catalogue.titleOf(book.id) }), "success");
  }
  return { mode: "shelf", shelfId: view.shelfId };
}

module.exports = { read, finishPlain, setUp: (run) => { onOver = run; } };
