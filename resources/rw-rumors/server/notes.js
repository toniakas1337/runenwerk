// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { RESOURCE, notes, slip } = require("./config.js");
const { Locale, report, refuse, refuseCount, inform } = require("./base.js");
const Boards = require("./boards.js");
const Log = require("./log.js");
const Lying = require("./lying.js");
const People = require("./people.js");
const Place = require("./place.js");
const Suspensions = require("./suspensions.js");
const Texts = require("./texts.js");
const Words = require("./words.js");

const Characters = Core.service("characters");

const HANDS = ["neat", "hasty", "block"];

function readHand(value) {
  return HANDS.includes(value) ? value : HANDS[0];
}

function countCarried(characterId) {
  return Texts.count("holder_id = ? AND state = 'carried' AND ends_at > ?", [characterId, Date.now()]);
}

async function demandRoom(characterId) {
  if ((await countCarried(characterId)) >= notes.carried) refuseCount("notes.full", notes.carried);
}

async function write(who, player, order) {
  await Suspensions.demandNone(who.account);
  const words = Words.readText(order, "note");
  await demandRoom(who.id);
  if ((await Log.count(who.account, "write")) >= notes.perDay) refuseCount("notes.tooManyToday", notes.perDay);
  const place = Place.locate(player) ?? refuse("noPlace");
  const note = await Texts.add({
    ...words, kind: "note", hand: readHand(order.hand), isSigned: order.isSigned === true, author: who, state: "carried", holderId: who.id, place, endsAt: Date.now() + notes.keepMs,
  });
  await Log.add(who, "write", { textId: note.id });
  return { text: Locale.text("notes.written"), chosen: note.id };
}

async function demandCarried(who, id) {
  const note = await Texts.get(id);
  if (!note || note.state !== "carried" || note.holderId !== who.id || note.isHidden || note.movedAt > Date.now()) refuse("notes.notYours");
  return note;
}

async function demandSpace(who, place) {
  if (Lying.count() >= notes.worldMax || Lying.countAround(place, notes.placeRadius) >= notes.perPlace) refuse("notes.crowded");
  if (Boards.isNear(place, notes.boardGap)) refuse("notes.atBoard");
  const own = await Texts.count(
    "state = 'lying' AND ends_at > ? AND id IN (SELECT text_id FROM rw_rumors_log WHERE account_id = ? AND action IN ('lay', 'door'))",
    [Date.now(), who.account],
  );
  if (own >= notes.lying) refuseCount("notes.tooManyLying", notes.lying);
}

async function showLaid(note) {
  const laid = await Texts.get(note.id);
  try {
    Lying.show(laid);
  } catch (err) {
    await Texts.change(laid, { state: "carried", holderId: note.holderId, isUnderDoor: false, movedAt: note.movedAt, endsAt: note.endsAt });
    throw err;
  }
}

async function lay(who, player, { id, isUnderDoor }) {
  await Suspensions.demandNone(who.account);
  const note = await demandCarried(who, id);
  const underDoor = isUnderDoor === true;
  const here = Place.demand(player);
  const place = underDoor ? Place.ahead(here, notes.door) : here;
  await demandSpace(who, place);
  const { area, x, y, z } = place;
  const now = Date.now();
  const patch = { state: "lying", holderId: null, isUnread: false, isUnderDoor: underDoor, area, x, y, z, movedAt: now, endsAt: now + notes.lieMs };
  if (!(await Texts.change(note, patch))) refuse("notes.notYours");
  await showLaid(note);
  await Log.add(who, underDoor ? "door" : "lay", { textId: id });
  return Locale.text(underDoor ? "notes.underDoor" : "notes.laid");
}

async function demandLying(player, id) {
  const note = await Texts.get(id);
  if (!note || note.state !== "lying" || note.isHidden || note.endsAt <= Date.now()) refuse("notes.gone");
  if (!Lying.isAt(player, id)) refuse("notes.left");
  return note;
}

async function take(who, player, id) {
  const note = await demandLying(player, id);
  await demandRoom(who.id);
  const now = Date.now();
  if (!(await Texts.change(note, { state: "carried", holderId: who.id, isUnderDoor: false, movedAt: now, endsAt: now + notes.keepMs }))) refuse("notes.gone");
  Lying.clear(id);
  await Log.add(who, "take", { textId: id });
  return Locale.text("notes.taken");
}

async function tear(who, { id }) {
  const note = await demandCarried(who, id);
  if (!(await Texts.change(note, { state: "gone", movedAt: Date.now(), endsAt: Date.now() }))) refuse("notes.notYours");
  await Log.add(who, "tear", { textId: id });
  return Locale.text("notes.torn");
}

function tellTaker(takerId, noteId) {
  const player = Characters.playerOf(takerId);
  if (!player) return;
  Texts.get(noteId)
    .then((note) => {
      if (note?.state === "carried" && note.holderId === takerId && !note.isHidden) inform(player, Locale.text("slip.found"));
    })
    .catch(report);
}

async function hand(who, player, { id, to }) {
  await Suspensions.demandNone(who.account);
  const note = await demandCarried(who, id);
  const target = People.near(player, who.id).find(({ character }) => character.id === to) ?? refuse("slip.gone");
  const { character: taker } = target;
  if ((await Log.count(who.account, "slip")) >= slip.perDay) refuseCount("slip.tooManyToday", slip.perDay);
  if ((await Log.count(who.account, "slip", { otherId: taker.id })) >= slip.perPerson) refuse("slip.tooManyToOne", { name: taker.name });
  if ((await countCarried(taker.id)) >= notes.carried) refuse("slip.full", { name: taker.name });
  const isNoticed = Math.random() < slip.noticeChance;
  const delay = isNoticed ? 0 : Math.round(slip.delayFrom + Math.random() * (slip.delayTo - slip.delayFrom));
  const movedAt = Date.now() + delay;
  if (!(await Texts.change(note, { holderId: taker.id, isUnread: true, movedAt, endsAt: movedAt + notes.keepMs }))) refuse("notes.notYours");
  await Log.add(who, "slip", { textId: id, otherId: taker.id });
  if (isNoticed) inform(target.player, Locale.text("slip.noticed", { name: who.name }), "warning");
  else setTimeout(() => tellTaker(taker.id, id), delay);
  console.info(`[${RESOURCE}] Note ${id} slipped from character ${who.id} to character ${taker.id}`);
  return Locale.text(isNoticed ? "slip.caught" : "slip.done", { name: taker.name });
}

async function read(who, { id }) {
  const note = await demandCarried(who, id);
  if (note.isUnread) await Texts.change(note, { isUnread: false });
}

function carried(characterId) {
  const now = Date.now();
  return Texts.select("holder_id = ? AND state = 'carried' AND is_hidden = 0 AND moved_at <= ? AND ends_at > ? ORDER BY moved_at DESC", [characterId, now, now]);
}

function countUnread(characterId) {
  const now = Date.now();
  return Texts.count("holder_id = ? AND state = 'carried' AND is_hidden = 0 AND is_unread = 1 AND moved_at <= ? AND ends_at > ?", [characterId, now, now]);
}

module.exports = { readHand, countCarried, demandRoom, write, lay, demandLying, take, tear, hand, read, carried, countUnread };
