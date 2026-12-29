// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const { RESOURCE, boards, notes } = require("./config.js");
const { Locale, refuse, refuseCount, announce } = require("./base.js");
const Boards = require("./boards.js");
const Log = require("./log.js");
const Notes = require("./notes.js");
const People = require("./people.js");
const Suspensions = require("./suspensions.js");
const Texts = require("./texts.js");
const { inTurn } = require("./turns.js");
const Words = require("./words.js");

function on(boardId) {
  return Texts.select("board_id = ? AND state = 'pinned' AND is_hidden = 0 AND ends_at > ? ORDER BY id", [boardId, Date.now()]);
}

function scraps(boardId) {
  return Texts.count(
    "id IN (SELECT text_id FROM rw_rumors_log WHERE action = 'confiscate' AND other_id = ? AND happened_at > ?)",
    [boardId, Date.now() - boards.scrapMs],
  );
}

async function hang(who, order, boardId) {
  const { place } = Boards.get(boardId) ?? refuse("boards.gone");
  const now = Date.now();
  const hanging = await Texts.select("board_id = ? AND state = 'pinned' AND ends_at > ?", [boardId, now]);
  if (hanging.length >= boards.sheets) refuse("notices.full");
  if (hanging.filter(({ author }) => author.id === who.id).length >= boards.perCharacter) refuseCount("notices.tooManyHere", boards.perCharacter);
  if ((await Log.count(who.account, "pin")) >= boards.perDay) refuseCount("notices.tooManyToday", boards.perDay);
  const notice = await Texts.add({
    ...order.words, kind: "notice", hand: Notes.readHand(order.hand), isSigned: order.isSigned === true, author: who, state: "pinned", boardId, place, endsAt: now + boards.hangMs,
  });
  await Log.add(who, "pin", { textId: notice.id, otherId: boardId });
  announce("pinned", { id: notice.id, boardId });
  return { text: Locale.text("notices.pinned"), chosen: notice.id };
}

async function pin(who, order, boardId) {
  await Suspensions.demandNone(who.account);
  const words = Words.readText(order, "notice");
  return inTurn(`board:${boardId}`, () => hang(who, { ...order, words }, boardId));
}

async function demandPinned(id, boardId) {
  const notice = await Texts.get(id);
  if (!notice || notice.state !== "pinned" || notice.boardId !== boardId || notice.isHidden || notice.endsAt <= Date.now()) refuse("notices.gone");
  return notice;
}

async function unpin(who, { id }, boardId) {
  const notice = await demandPinned(id, boardId);
  if (notice.author.id !== who.id) refuse("notices.notYours");
  if (!(await Texts.change(notice, { state: "gone", movedAt: Date.now(), endsAt: Date.now() }))) refuse("notices.gone");
  await Log.add(who, "unpin", { textId: id, otherId: boardId });
  return Locale.text("notices.unpinned");
}

async function confiscate(who, player, { id }, boardId) {
  if (!(await People.isWarden(player))) refuse("notices.notWarden");
  const notice = await demandPinned(id, boardId);
  const now = Date.now();
  const hasRoom = (await Notes.countCarried(who.id)) < notes.carried;
  const patch = hasRoom ? { state: "carried", holderId: who.id, boardId: null, movedAt: now, endsAt: now + notes.keepMs } : { state: "gone", boardId: null, movedAt: now, endsAt: now };
  if (!(await Texts.change(notice, patch))) refuse("notices.gone");
  await Log.add(who, "confiscate", { textId: id, otherId: boardId });
  announce("confiscated", { id, boardId, characterId: who.id });
  console.info(`[${RESOURCE}] Notice ${id} taken off board ${boardId} by character ${who.id}`);
  return Locale.text(hasRoom ? "notices.confiscated" : "notices.tornOff");
}

module.exports = { on, scraps, demandPinned, pin, unpin, confiscate };
