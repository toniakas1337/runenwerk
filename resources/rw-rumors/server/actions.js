// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const { Locale, refuse } = require("./base.js");
const Boards = require("./boards.js");
const Echoes = require("./echoes.js");
const Memory = require("./memory.js");
const Notes = require("./notes.js");
const Notices = require("./notices.js");
const Reports = require("./reports.js");
const Review = require("./review.js");
const Talk = require("./talk.js");
const Texts = require("./texts.js");
const Upkeep = require("./upkeep.js");
const Windows = require("./windows.js");

function withdraw(ids) {
  ids.forEach(Upkeep.withdraw);
  Windows.shut((view) => ids.includes(view.textId), "notes.gone");
  Windows.touch((view) => view.mode === "desk" || view.mode === "board");
}

async function complain(who, text, reason) {
  const isHidden = await Reports.add(who, text, reason);
  if (isHidden) withdraw([text.id]);
  return Locale.text(isHidden ? "reports.hidden" : "reports.sent");
}

async function reportFromDesk(player, who, { id, reason }) {
  const knows = Echoes.rumor(id) && Memory.of(who.id)?.has(id);
  const text = await Texts.get(id);
  const holds = text?.state === "carried" && text.holderId === who.id && !text.isHidden && text.movedAt <= Date.now();
  if (!text || (!knows && !holds)) refuse("reports.gone");
  return complain(who, text, reason);
}

async function reportFromBoard(player, who, { id, reason }, view) {
  return complain(who, await Notices.demandPinned(id, view.boardId), reason);
}

function endFound(player, text) {
  Windows.close(player);
  return text;
}

async function reportFound(player, who, { reason }, view) {
  const text = await complain(who, await Notes.demandLying(player, view.textId), reason);
  return endFound(player, text);
}

async function takeFound(player, who, order, view) {
  const text = await Notes.take(who, player, view.textId);
  Windows.shut((other, reader) => other.textId === view.textId && reader.id !== player.id, "notes.gone");
  return endFound(player, text);
}

function onBoard(run) {
  return async (player, who, order, view) => {
    const result = await run(player, who, order, view);
    Windows.touch((other) => other.boardId === view.boardId && other !== view);
    return result;
  };
}

function staff(right, run) {
  return async (player, who, order) => {
    await Review.demand(player, right);
    return run(player, who, order);
  };
}

async function removeText(player, who, order) {
  const { text, ids } = await Review.remove(who, order);
  withdraw(ids);
  return text;
}

async function releaseText(player, who, order) {
  const { text, released } = await Review.release(who, order);
  Upkeep.restore(released);
  return text;
}

async function removeBoard(player, who, order) {
  const text = await Boards.remove(who, order);
  await Upkeep.closeBoard(order.id);
  Windows.shut((view) => view.boardId === order.id, "boards.gone");
  return text;
}

function pickText(player, who, { id }) {
  Windows.update(player, { picked: Number.isSafeInteger(id) ? id : 0 });
}

function searchTexts(player, who, order) {
  Windows.update(player, Review.readSearch(order));
}

module.exports = {
  removeBoard,
  desk: {
    look: () => undefined,
    start: (player, who, order) => Talk.start(who, player, order),
    tell: (player, who, order) => Talk.tell(who, player, order),
    forget: (player, who, order) => Talk.forget(who, order),
    write: (player, who, order) => Notes.write(who, player, order),
    read: (player, who, order) => Notes.read(who, order),
    lay: (player, who, order) => Notes.lay(who, player, order),
    hand: (player, who, order) => Notes.hand(who, player, order),
    tear: (player, who, order) => Notes.tear(who, order),
    report: reportFromDesk,
  },
  board: {
    pin: onBoard((player, who, order, view) => Notices.pin(who, order, view.boardId)),
    unpin: onBoard((player, who, order, view) => Notices.unpin(who, order, view.boardId)),
    confiscate: onBoard((player, who, order, view) => Notices.confiscate(who, player, order, view.boardId)),
    report: reportFromBoard,
  },
  found: { take: takeFound, report: reportFound },
  staff: {
    pick: staff("texts", pickText),
    search: staff("texts", searchTexts),
    remove: staff("texts", removeText),
    release: staff("texts", releaseText),
    lift: staff("texts", (player, who, order) => Review.lift(who, order)),
    createBoard: staff("boards", (player, who, order) => Boards.create(who, player, order)),
    turnBoard: staff("boards", (player, who, order) => Boards.turn(who, player, order)),
    removeBoard: staff("boards", removeBoard),
  },
};
