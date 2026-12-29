// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { LIGHTINGS, founding, members, notices } = require("./config.js");
const { Locale, refuse, daysSince } = require("./base.js");
const Entrance = require("./entrance.js");
const Founding = require("./founding.js");
const Log = require("./log.js");
const Near = require("./near.js");
const Notices = require("./notices.js");
const Ranks = require("./ranks.js");
const Room = require("./room.js");
const Signs = require("./signs.js");
const Staff = require("./staff.js");
const Store = require("./store.js");
const { LIMITS } = require("./words.js");

const Money = Core.service("money");

function codes() {
  return {
    locale: Locale.code,
    texts: Locale.table("page."),
    signs: Signs,
    limits: { ...LIMITS, notice: [3, notices.length] },
  };
}

function byRank(a, b) {
  return b.rank - a.rank || a.joinedAt - b.joinedAt;
}

function describeMembers(society, characterId) {
  return [...society.members.values()].sort(byRank).map((member) => ({
    id: member.characterId,
    name: Store.nameOf(member.characterId),
    rank: member.rank,
    isMe: member.characterId === characterId,
    joined: daysSince(member.joinedAt),
    seen: daysSince(member.seenAt),
  }));
}

function describeEntrance(player, society) {
  if (!society.entrance) return null;
  return { hint: society.hint, metres: Entrance.distanceTo(player, society), movableIn: Entrance.daysUntilMove(society) };
}

async function describeNotices(society, characterId, canRemove) {
  return (await Notices.list(society.id)).map((notice) => ({
    id: notice.id,
    author: Store.nameOf(notice.characterId),
    text: notice.text,
    days: daysSince(notice.postedAt),
    canRemove: canRemove || notice.characterId === characterId,
  }));
}

async function describeSociety(player, characterId, society) {
  const me = society.members.get(characterId);
  const rights = Ranks.rightsOf(me);
  const people = rights.invite ? Near.names(player, characterId, members.inviteDistance) : [];
  return {
    id: society.id,
    name: society.name,
    sign: society.sign,
    rank: me.rank,
    rights,
    founded: daysSince(society.foundedAt),
    max: members.max,
    members: describeMembers(society, characterId),
    strangers: people.filter(({ id }) => !society.members.has(id)),
    notices: await describeNotices(society, characterId, me.rank >= Ranks.ELDER),
    entrance: describeEntrance(player, society),
    password: society.password,
    lighting: society.lighting,
    isInside: Room.isInside(player, society.id),
  };
}

async function describeFounding(player, characterId) {
  const plan = Founding.planOf(characterId);
  return {
    canFound: !Founding.isFull(characterId),
    limit: founding.perCharacter,
    needed: founding.founders - 1,
    fee: founding.fee,
    cash: await Money.cash(player),
    takesAccount: founding.takesAccount,
    people: Near.names(player, characterId, founding.distance),
    pending: plan ? { name: plan.name, sign: plan.sign, people: plan.founders.map(({ name }) => name) } : null,
  };
}

async function readSociety(player, character, view) {
  const mine = Store.of(character.id);
  const society = mine.find(({ id }) => id === view.societyId) ?? mine[0] ?? null;
  return {
    mode: "society",
    mine: mine.map(({ id, name }) => ({ id, name })),
    society: society && (await describeSociety(player, character.id, society)),
    found: await describeFounding(player, character.id),
    lightings: LIGHTINGS,
  };
}

async function describeLog(societyId) {
  const rows = await Log.list(societyId);
  const ids = rows.flatMap((row) => [row.actor_id, row.target_id]).filter((id) => id !== null).map(Number);
  await Store.learnNames(ids);
  const nameOf = (id) => (id === null ? "" : Store.nameOf(Number(id)));
  return rows.map((row) => ({ kind: String(row.kind), actor: nameOf(row.actor_id), target: nameOf(row.target_id), isStaff: Number(row.is_staff) === 1, detail: String(row.detail), at: Number(row.noted_at) }));
}

async function describeForStaff(player, id) {
  const society = Store.get(id);
  if (!society) return { id, isGone: true, log: await describeLog(id) };
  return {
    id,
    isGone: false,
    name: society.name,
    sign: society.sign,
    hint: society.hint,
    password: society.password,
    metres: Entrance.distanceTo(player, society),
    hasEntrance: society.entrance !== null,
    members: describeMembers(society, null),
    inside: Room.membersInside(society).length,
    notices: await describeNotices(society, null, true),
    log: await describeLog(id),
  };
}

async function readStaff(player, view) {
  if (!(await Staff.can(player, "see"))) refuse("staff.notAllowed");
  const gone = await Store.closed();
  const societies = [
    ...Store.all().map(({ id, name, sign, members: list, foundedAt }) => ({ id, name, sign, count: list.size, at: foundedAt, isGone: false })),
    ...gone.map((row) => ({ id: Number(row.id), name: String(row.name), sign: String(row.sign), count: 0, at: Number(row.ended_at), isGone: true })),
  ];
  return {
    mode: "staff",
    societies,
    chosen: societies.some(({ id }) => id === view.chosenId) ? await describeForStaff(player, view.chosenId) : null,
    canAct: await Staff.can(player, "act"),
    canVisit: await Staff.can(player, "visit"),
  };
}

function read(player, character, view) {
  return view.mode === "staff" ? readStaff(player, view) : readSociety(player, character, view);
}

module.exports = { codes, read };
