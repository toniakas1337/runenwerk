// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const Money = Core.service("money");
const Config = require("./config.js");
const Letters = require("./letters.js");
const Blocks = require("./blocks.js");
const Reports = require("./reports.js");
const Howlers = require("./howlers.js");
const Review = require("./review.js");
const { Locale, send, announce, namesOf } = require("./util.js");

const { RESOURCE } = Config;
const GONE = { error: Locale.text("errors.letterGone") };

function describe(letter, nameOf, reported, blocked) {
  return {
    id: letter.id,
    kind: letter.kind,
    from: nameOf(letter.sender),
    at: letter.deliveredAt,
    isRead: letter.isRead,
    isKept: letter.isKept,
    isReported: reported.has(letter.id),
    isBlocked: blocked.has(letter.sender),
  };
}

async function read(player, character) {
  const [letters, flying, blocks, reported, cash, canReview] = await Promise.all([
    Letters.inbox(character.id),
    Letters.flying(character.id),
    Blocks.of(character.id),
    Reports.lettersOf(character.id),
    Money.cash(player),
    Review.isAllowed(player),
  ]);
  const nameOf = await namesOf([...letters.map((letter) => letter.sender), ...flying.map((letter) => letter.recipient), ...blocks.map((block) => block.character)]);
  const blocked = new Set(blocks.map((block) => block.character));
  return {
    name: character.name,
    cash,
    canReview,
    letters: letters.map((letter) => describe(letter, nameOf, reported, blocked)),
    flying: flying.map((letter) => ({ kind: letter.kind, to: nameOf(letter.recipient), remaining: Math.max(0, letter.arrivesAt - Date.now()) })),
    blocks: blocks.map((block) => ({ id: block.character, name: nameOf(block.character) })),
    postage: Config.postage,
    length: Config.length,
    capacity: Config.mailbox,
  };
}

async function openLetter(player, character, data) {
  const letter = await Letters.received(character.id, Number(data?.id));
  if (!letter) return GONE;
  if (letter.kind === "howler" && !letter.isRead) {
    if (Howlers.isDown(character.id)) return { error: Locale.text("errors.downed") };
    send(player, "rw-post:off", {});
    await Howlers.burst(player, letter);
    return null;
  }
  if (await Letters.markRead(letter.id)) announce("rw:post:read", { id: letter.id, kind: letter.kind, sender: letter.sender, recipient: letter.recipient });
  send(player, "rw-post:letter", { id: letter.id, text: letter.body });
  return null;
}

async function keep(player, character, data) {
  const letter = await Letters.received(character.id, Number(data?.id));
  if (!letter) return GONE;
  if (letter.isKept) {
    await Letters.setKept(letter.id, false);
    return { message: Locale.text("done.unkept") };
  }
  const kept = (await Letters.inbox(character.id)).filter((entry) => entry.isKept).length;
  if (kept >= Config.kept) return { error: Locale.plural("errors.keptFull", Config.kept) };
  await Letters.setKept(letter.id, true);
  return { message: Locale.text("done.kept") };
}

async function discard(player, character, data) {
  const letter = await Letters.received(character.id, Number(data?.id));
  if (!letter) return GONE;
  if (letter.kind === "howler" && !letter.isRead) return { error: Locale.text("errors.howlerStays") };
  await Letters.remove(letter.id);
  return { message: Locale.text("done.discarded") };
}

async function block(player, character, data) {
  const letter = await Letters.received(character.id, Number(data?.id));
  if (!letter) return GONE;
  await Blocks.add(character.id, letter);
  const nameOf = await namesOf([letter.sender]);
  return { message: Locale.text("done.blocked", { name: nameOf(letter.sender) }) };
}

async function unblock(player, character, data) {
  await Blocks.lift(character.id, Number(data?.id));
  return { message: Locale.text("done.unblocked") };
}

async function reportLetter(player, character, data) {
  const letter = await Letters.received(character.id, Number(data?.id));
  if (!letter || !letter.isRead) return GONE;
  if ((await Reports.countSince(character.id, Date.now() - Config.HOUR_MS)) >= Config.reportsPerHour) return { error: Locale.text("errors.tooManyReports") };
  const id = await Reports.add(letter);
  if (!id) return { error: Locale.text("errors.alreadyReported") };
  announce("rw:post:reported", { id, letter: letter.id, kind: letter.kind, sender: letter.sender, recipient: letter.recipient });
  console.info(`[${RESOURCE}] Letter ${letter.id} reported by character ${character.id}, report ${id}`);
  await Review.alertStaff();
  return { message: Locale.text("done.reported") };
}

module.exports = { read, openLetter, keep, discard, block, unblock, reportLetter };
