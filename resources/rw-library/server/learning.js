// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { RESOURCE } = require("./config.js");
const { Locale, report, plays, announce } = require("./base.js");
const Catalogue = require("./catalogue.js");
const Records = require("./records.js");

const Characters = Core.service("characters");
const Chronicle = Core.service("chronicle", ["add"]);
const School = Core.service("school", ["knows"]);
const Spells = Core.service("spells");

async function knowsFromSchool(characterId, book) {
  return Boolean(book.topic) && Core.has("school") && (await School.knows(characterId, book.topic)) === true;
}

async function grant(player, characterId, book) {
  if (!book.spell || !plays(player, characterId)) return;
  try {
    await Spells.grant(player, book.spell, { module: RESOURCE, reason: `Library: read ${book.id}` });
  } catch (err) {
    console.error(`[${RESOURCE}] The spell ${book.spell} did not reach character ${characterId}, the next login makes up for it.`);
    report(err);
  }
}

async function withdraw(player, characterId, book) {
  if (!book.spell || !plays(player, characterId) || (await knowsFromSchool(characterId, book))) return;
  if ((await Spells.missing(player, [book.spell])).length) return;
  await Spells.revoke(player, book.spell, { module: RESOURCE, reason: `Library: ${book.id} no longer counts` });
}

function remember(characterId, book) {
  if (!Core.has("chronicle")) return;
  Promise.resolve(Chronicle.add(characterId, {
    module: RESOURCE,
    kind: "library",
    key: "chronicle.firstForbidden",
    values: { title: Catalogue.titleOf(book.id) },
    mark: "firstForbidden",
    visibility: "private",
  })).catch(report);
}

async function finish(player, character, book) {
  await grant(player, character.id, book);
  if (book.kind === "forbidden") remember(character.id, book);
  announce("finished", { characterId: character.id, book: book.id, kind: book.kind, step: book.step, spell: book.spell });
  console.info(`[${RESOURCE}] Character ${character.id} (${character.name}) has finished ${book.id}`);
}

async function sync({ player, character }) {
  const rows = (await Records.of(character.id)).filter((row) => row.kind === "forbidden" && row.status !== "reading");
  for (const row of rows) {
    const book = Catalogue.known(row.book);
    if (!book?.spell || !plays(player, character.id)) continue;
    if (row.status === "taken" || Catalogue.isLocked(book)) await withdraw(player, character.id, book);
    else if ((await Spells.missing(player, [book.spell])).length) await grant(player, character.id, book);
  }
}

async function take(characterId, bookId) {
  if (!(await Records.take(characterId, bookId))) return false;
  const book = Catalogue.known(bookId);
  const player = Characters.playerOf(characterId);
  if (book && player) await withdraw(player, characterId, book);
  return true;
}

module.exports = { knowsFromSchool, finish, sync, take, textFor: (book) => Locale.text(book.spell ? "reading.learned" : "reading.understood", { title: Catalogue.titleOf(book.id) }) };
