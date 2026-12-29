// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const { members, founding } = require("./config.js");
const { Locale, refuse, refuseCount, plays, inform, tell } = require("./base.js");
const Asking = require("./asking.js");
const Diary = require("./diary.js");
const Founding = require("./founding.js");
const Log = require("./log.js");
const Near = require("./near.js");
const Ranks = require("./ranks.js");
const Room = require("./room.js");
const Store = require("./store.js");
const { inTurn } = require("./turns.js");

function findOther(society, member, id) {
  const other = Number.isInteger(id) ? society.members.get(id) : null;
  if (!other || other === member) refuse("members.gone");
  return other;
}

function join(player, society, person) {
  return inTurn(society.id, async () => {
    if (Store.get(society.id) !== society || society.members.size >= members.max || society.members.has(person.characterId)) refuse("members.declined", { name: person.name });
    if (!plays(person.player, person.characterId) || !Near.isNear(player, person.player, members.inviteDistance)) refuse("members.declined", { name: person.name });
    await Store.addMember(society.id, person.characterId, Ranks.NOVICE);
  });
}

async function settleInvite(player, character, society, person) {
  const question = {
    title: Locale.text("title"),
    text: Locale.text("members.ask", { name: character.name }),
    yes: Locale.text("yes"),
    no: Locale.text("no"),
  };
  const answer = await Asking.ask(person, question, founding.answerMs);
  if (!answer) Asking.pause(character.id, person.characterId);
  if (answer && Founding.isFull(person.characterId)) inform(person.player, Locale.text("limitReached"), "warning");
  if (!answer || Founding.isFull(person.characterId)) refuse("members.declined", { name: person.name });
  await join(player, society, person);
  await Log.add({ societyId: society.id, kind: "joined", actorId: person.characterId, targetId: character.id });
  Diary.write(person.characterId, "joined", society.name);
  inform(person.player, Locale.text("members.welcome", { society: society.name }), "success");
  inform(player, Locale.text("members.joined", { name: person.name }), "success");
}

function invite(player, character, { society, member }, order) {
  Ranks.demand(member, "invite");
  if (society.members.size >= members.max) refuseCount("members.full", members.max);
  const person = Near.find(player, character.id, members.inviteDistance, order.to) ?? refuse("people.gone");
  if (society.members.has(person.characterId)) refuse("members.already", { name: person.name });
  if (Asking.isAsked(person.characterId)) refuse("people.busy", { name: person.name });
  if (Asking.isPaused(character.id, person.characterId)) refuse("people.paused", { name: person.name });
  return { text: Locale.text("members.invited", { name: person.name }), run: () => settleInvite(player, character, society, person) };
}

async function setRank(character, { society, member }, order) {
  Ranks.demand(member, "ranks");
  const other = findOther(society, member, order.id);
  if (!Number.isInteger(order.rank) || order.rank < Ranks.NOVICE || order.rank >= member.rank || other.rank >= member.rank) refuse("ranks.notAllowed");
  if (other.rank === order.rank) return "";
  await Store.setRank(society, order.id, order.rank);
  const rank = Locale.text(`ranks.${order.rank}`);
  await Log.add({ societyId: society.id, kind: "rank", actorId: character.id, targetId: order.id, detail: rank });
  tell(order.id, Locale.text("members.newRank", { society: society.name, rank }));
  return Locale.text("members.rankSet", { name: Store.nameOf(order.id), rank });
}

async function passOn(society, fromId, toId, actorId) {
  await Store.swapLeader(society, fromId, toId, Ranks.LEADER, Ranks.ELDER);
  await Log.add({ societyId: society.id, kind: "leader", actorId, targetId: toId });
  Diary.write(toId, "leader", society.name);
  tell(toId, Locale.text("members.nowLeader", { society: society.name }), "success");
}

async function handOver(character, { society, member }, order) {
  if (member.rank !== Ranks.LEADER) refuse("ranks.notAllowed");
  findOther(society, member, order.id);
  await passOn(society, character.id, order.id, character.id);
  return Locale.text("members.handedOver", { name: Store.nameOf(order.id) });
}

async function expel(character, { society, member }, order) {
  Ranks.demand(member, "expel");
  const other = findOther(society, member, order.id);
  if (other.rank >= member.rank) refuse("ranks.notAllowed");
  await Store.dropMember(society, order.id);
  await Log.add({ societyId: society.id, kind: "expelled", actorId: character.id, targetId: order.id });
  Diary.write(order.id, "left", society.name);
  tell(order.id, Locale.text("members.youLeft", { society: society.name }), "warning");
  Room.evict(society, order.id);
  return Locale.text("members.expelled", { name: Store.nameOf(order.id) });
}

async function dissolve(society, { actorId = null, isStaff = false, kind = "dissolved", detail = "", notice }) {
  await Store.close(society);
  await Log.add({ societyId: society.id, kind, actorId, isStaff, detail: detail || society.name });
  for (const id of society.members.keys()) {
    Diary.write(id, "dissolved", society.name);
    if (id !== actorId || isStaff) tell(id, notice ?? Locale.text("society.dissolved", { society: society.name }), "warning");
  }
  Room.evict(society);
}

async function leave(character, { society, member }) {
  if (society.members.size === 1) {
    await dissolve(society, { actorId: character.id });
    return Locale.text("society.dissolved", { society: society.name });
  }
  if (member.rank === Ranks.LEADER) refuse("members.leaderStays");
  await Store.dropMember(society, character.id);
  await Log.add({ societyId: society.id, kind: "left", actorId: character.id });
  Diary.write(character.id, "left", society.name);
  Room.evict(society, character.id);
  return Locale.text("members.youLeft", { society: society.name });
}

async function dissolveOwn(character, { society, member }) {
  if (member.rank !== Ranks.LEADER) refuse("ranks.notAllowed");
  await dissolve(society, { actorId: character.id });
  return Locale.text("society.dissolved", { society: society.name });
}

module.exports = { invite, setRank, handOver, passOn, expel, leave, dissolve, dissolveOwn };
