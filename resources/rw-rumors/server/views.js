// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { HOUR_MS, length, notes, slip, talk, boards } = require("./config.js");
const { Locale, refuse } = require("./base.js");
const Boards = require("./boards.js");
const Notes = require("./notes.js");
const Notices = require("./notices.js");
const People = require("./people.js");
const Reports = require("./reports.js");
const Review = require("./review.js");
const Suspensions = require("./suspensions.js");
const Talk = require("./talk.js");

const FRESH_MS = 24 * HOUR_MS;
const CM_PER_METRE = 100;

function codes() {
  return {
    locale: Locale.code,
    texts: Locale.table("page."),
    limits: {
      ...length,
      boardTitle: Boards.titleMax,
      noteHours: Math.round(notes.lieMs / HOUR_MS),
      boardHours: Math.round(boards.hangMs / HOUR_MS),
      talkHours: Math.round(talk.placeMs / HOUR_MS),
      slipMetres: slip.reach / CM_PER_METRE,
      hasBoardModel: boards.model !== "",
    },
  };
}

function sheet(text, characterId) {
  return {
    id: text.id,
    kind: text.kind,
    title: text.title,
    text: text.body,
    hand: text.hand,
    signature: text.isSigned ? text.author.name : "",
    isOwn: text.author.id === characterId,
  };
}

async function readBan(account) {
  const ban = await Suspensions.of(account);
  return ban && { reason: ban.reason, until: Suspensions.dateOf(ban.until) };
}

async function readDesk(player, who) {
  const [heard, carried, reported, ban] = await Promise.all([Talk.known(who), Notes.carried(who.id), Reports.by(who.account), readBan(who.account)]);
  return {
    mode: "desk",
    ban,
    heard: heard.filter(({ id }) => !reported.has(id)),
    notes: carried.filter(({ id }) => !reported.has(id)).map((note) => ({ ...sheet(note, who.id), isUnread: note.isUnread })),
    people: People.near(player, who.id).map(({ character }) => ({ id: character.id, name: character.name })),
  };
}

async function readBoard(player, who, { boardId }) {
  const board = Boards.get(boardId) ?? refuse("boards.gone");
  const [notices, scraps, reported, isWarden, ban] = await Promise.all([
    Notices.on(boardId),
    Notices.scraps(boardId),
    Reports.by(who.account),
    People.isWarden(player),
    readBan(who.account),
  ]);
  return {
    mode: "board",
    boardId,
    title: board.title,
    ban,
    isWarden,
    isFull: notices.length >= boards.sheets,
    scraps,
    notices: notices
      .filter(({ id }) => !reported.has(id))
      .map((notice) => ({ ...sheet(notice, who.id), at: notice.createdAt, isFresh: notice.createdAt > Date.now() - FRESH_MS })),
  };
}

async function readFound(player, who, { textId }) {
  const note = await Notes.demandLying(player, textId);
  if ((await Reports.by(who.account)).has(textId)) refuse("notes.reported");
  return { mode: "found", note: sheet(note, who.id), isUnderDoor: note.isUnderDoor };
}

const READERS = { desk: readDesk, board: readBoard, found: readFound };

function read(player, who, view) {
  return view.mode === "staff" ? Review.read(player, who, view) : READERS[view.mode](player, who, view);
}

module.exports = { codes, read };
