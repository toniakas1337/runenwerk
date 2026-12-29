// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { LIGHTINGS } = require("./config.js");
const { Locale, refuse, report } = require("./base.js");
const Entrance = require("./entrance.js");
const Founding = require("./founding.js");
const Knock = require("./knock.js");
const Log = require("./log.js");
const Members = require("./members.js");
const Notices = require("./notices.js");
const Ranks = require("./ranks.js");
const Room = require("./room.js");
const Signal = require("./signal.js");
const Staff = require("./staff.js");
const Store = require("./store.js");
const Words = require("./words.js");

const DONE = { isDone: true };

const relights = Core.limiter({ amount: 1, windowMs: 60000 });

async function setPassword({ society, member }, order) {
  Ranks.demand(member, "password");
  const isEmpty = Words.clean(order.password) === "";
  await Store.set(society, "password", isEmpty ? "" : Words.read(order.password, "password"));
  await Log.add({ societyId: society.id, kind: "password", actorId: member.characterId, detail: society.password });
  return Locale.text(isEmpty ? "knock.passwordGone" : "knock.passwordSet");
}

async function setLighting({ society, member }, order) {
  Ranks.demand(member, "light");
  if (!LIGHTINGS.includes(order.lighting)) refuse("failed");
  if (order.lighting === society.lighting) return "";
  if (!relights.allow(society.id)) refuse("room.relitJustNow");
  await Store.set(society, "lighting", order.lighting);
  Room.relight(society);
  return Locale.text("room.relit");
}

async function goIn(player, character, { society }) {
  await Entrance.goIn(player, character, society);
  return DONE;
}

function hide(run) {
  return (player, character, own, order) => {
    Ranks.demand(own.member, "entrance");
    return run(player, character, own, order);
  };
}

const COMMON = {
  look: () => "",
  turn: (player, character, order) => ({ change: { societyId: Store.demand(order.id, character.id).society.id } }),
  found: Founding.start,
  knock: Knock.start,
};

const OWN = {
  signal: (player, character) => {
    Signal.give(player, character);
    return DONE;
  },
  post: (player, character, own, order) => Notices.post(character, own, order),
  unpost: (player, character, own, order) => Notices.remove(character, own, order),
  invite: Members.invite,
  rank: (player, character, own, order) => Members.setRank(character, own, order),
  handOver: (player, character, own, order) => Members.handOver(character, own, order),
  expel: (player, character, own, order) => Members.expel(character, own, order),
  leave: (player, character, own) => Members.leave(character, own),
  dissolve: (player, character, own) => Members.dissolveOwn(character, own),
  place: hide((player, character, { society }, order) => Entrance.place(player, character, society, order)),
  describe: hide((player, character, { society }, order) => Entrance.describe(character, society, order)),
  password: (player, character, own, order) => setPassword(own, order),
  lighting: (player, character, own, order) => setLighting(own, order),
  enter: goIn,
  exit: (player) => {
    Room.leave(player).catch(report);
    return DONE;
  },
};

const STAFF = {
  look: Staff.look,
  rename: Staff.rename,
  dissolve: Staff.dissolve,
  removeNotice: Staff.removeNotice,
  visit: Staff.visit,
};

module.exports = { COMMON, OWN, STAFF };
