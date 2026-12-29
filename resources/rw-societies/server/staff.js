// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { permissions } = require("./config.js");
const { Locale, refuse, plays, tell } = require("./base.js");
const Log = require("./log.js");
const Members = require("./members.js");
const Notices = require("./notices.js");
const Room = require("./room.js");
const Store = require("./store.js");
const Travel = require("./travel.js");
const Words = require("./words.js");

const Permissions = Core.service("permissions", ["can"]);

async function can(player, what) {
  return Core.has("permissions") && (await Permissions.can(player, permissions[what])) === true;
}

async function demand(player, characterId, what) {
  if (!(await can(player, "see")) || (what !== "see" && !(await can(player, what)))) refuse("staff.notAllowed");
  if (!plays(player, characterId)) refuse("failed");
}

function chosen(view) {
  return Store.get(view.chosenId) ?? refuse("staff.gone");
}

function open(player, character) {
  return demand(player, character.id, "see").then(() => ({ mode: "staff", chosenId: null }));
}

async function look(player, character, order, view) {
  await demand(player, character.id, "see");
  const id = Number.isInteger(order.id) ? order.id : null;
  if (id !== null && id !== view.chosenId) await Log.add({ societyId: id, kind: "looked", actorId: character.id, isStaff: true });
  return { mode: "staff", chosenId: id };
}

function tellAll(society, text) {
  for (const id of society.members.keys()) tell(id, text, "warning");
}

async function rename(player, character, order, view) {
  await demand(player, character.id, "act");
  const society = chosen(view);
  const name = Words.readName(order.name);
  const reason = Words.read(order.reason, "reason");
  const before = society.name;
  await Store.set(society, "name", name);
  await Log.add({ societyId: society.id, kind: "renamed", actorId: character.id, isStaff: true, detail: `${before} → ${name}: ${reason}` });
  tellAll(society, Locale.text("staff.renamedNotice", { before, name, reason }));
  return Locale.text("staff.renamed", { name });
}

async function dissolve(player, character, order, view) {
  await demand(player, character.id, "act");
  const society = chosen(view);
  const reason = Words.read(order.reason, "reason");
  await Members.dissolve(society, { actorId: character.id, isStaff: true, detail: reason, notice: Locale.text("staff.dissolvedNotice", { name: society.name, reason }) });
  return Locale.text("staff.dissolved", { name: society.name });
}

async function removeNotice(player, character, order, view) {
  await demand(player, character.id, "act");
  const society = chosen(view);
  const reason = Words.read(order.reason, "reason");
  const notice = await Notices.find(society.id, order.id);
  await Notices.drop(notice.id);
  const authorId = Number(notice.character_id);
  await Log.add({ societyId: society.id, kind: "notice", actorId: character.id, targetId: authorId, isStaff: true, detail: `${reason}: ${notice.text}`.slice(0, 1000) });
  tell(authorId, Locale.text("staff.noticeRemovedNotice", { reason }), "warning");
  return Locale.text("notices.removed");
}

async function visit(player, character, order, view) {
  await demand(player, character.id, "visit");
  const society = chosen(view);
  await Log.add({ societyId: society.id, kind: "visited", actorId: character.id, isStaff: true, detail: order.isRoom === true ? "room" : "entrance" });
  if (order.isRoom === true) {
    Room.enter(player, character.id, society, "staff");
  } else {
    if (!society.entrance) refuse("staff.noEntrance");
    await Travel.bring(player, society.entrance);
  }
  return { isDone: true };
}

module.exports = { can, open, look, rename, dissolve, removeNotice, visit };
