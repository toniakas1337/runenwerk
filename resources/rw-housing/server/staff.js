// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { RESOURCE, permissions } = require("./config.js");
const { Locale, refuse, readReason } = require("./base.js");
const Inside = require("./inside.js");
const Lease = require("./lease.js");
const Lodgings = require("./lodgings.js");
const Log = require("./log.js");
const Rooms = require("./rooms.js");
const Tenancies = require("./tenancies.js");

const Db = Core.service("db");
const Permissions = Core.service("permissions", ["can"]);

const MANAGE = "manage";
const INSPECT = "inspect";

async function may(player, what) {
  return Core.has("permissions") && (await Permissions.can(player, permissions[what])) === true;
}

async function rights(player) {
  const [canManage, canInspect] = await Promise.all([may(player, MANAGE), may(player, INSPECT)]);
  return { canManage, canInspect };
}

async function demand(player, what) {
  if (!(await may(player, what))) refuse("staff.notAllowed");
}

function manage(run) {
  return async (player, character, order) => {
    await demand(player, MANAGE);
    return run(player, order, character);
  };
}

function checkEmpty(roomId) {
  if (Lodgings.all().some((lodging) => lodging.roomId === roomId && Inside.within(lodging.id).length)) refuse("staff.roomBusy");
}

function moveEntry(player, order) {
  checkEmpty(order.id);
  return Rooms.moveEntry(player, order);
}

function placeChest(player, order) {
  checkEmpty(order.id);
  return Rooms.placeChest(player, order);
}

function removeRoom(player, order) {
  return Lease.inOrder(() => {
    if (Lodgings.usesOf(order.id)) refuse("staff.roomUsed");
    return Rooms.remove(player, order);
  });
}

function create(player, order) {
  return Lease.inOrder(() => Lodgings.create(player, order));
}

function change(player, order) {
  return Lease.inOrder(async () => {
    const text = await Lodgings.change(player, order);
    const tenancy = Tenancies.of(order.id);
    if (!tenancy) return text;
    const { title } = Lodgings.demand(order.id);
    await Db.query("UPDATE rw_housing_tenancy SET lodging_title = ? WHERE id = ?", [title, tenancy.id]);
    Tenancies.change(tenancy, { title });
    return text;
  });
}

async function end(player, order, character) {
  const text = await Lease.evict(order.id, character.id, readReason(order.reason));
  console.info(`[${RESOURCE}] Account ${player.accountId} ended the tenancy of lodging ${order.id}`);
  return text;
}

async function remove(player, order, character) {
  Lodgings.demand(order.id);
  if (Tenancies.of(order.id)) await end(player, order, character);
  return Lease.inOrder(() => {
    if (Tenancies.of(order.id)) refuse("staff.stillRented");
    Inside.turnOut(Inside.within(order.id), "inside.closed");
    return Lodgings.remove(player, order);
  });
}

async function note(player, character, { id, reason: wanted }, what) {
  await demand(player, INSPECT);
  const lodging = Lodgings.demand(id);
  const reason = readReason(wanted);
  await Log.write(id, character.id, what, reason);
  console.info(`[${RESOURCE}] Lodging ${id} "${lodging.title}": ${what} by account ${player.accountId}, ${reason}`);
  return lodging;
}

async function inspect(player, character, order) {
  await note(player, character, order, "inspect");
  return Locale.text("staff.inspected");
}

async function visit(player, character, order) {
  const lodging = await note(player, character, order, "visit");
  await Inside.enter(player, character, lodging, Inside.STAFF);
}

module.exports = {
  rights,
  inspect,
  visit,
  createRoom: manage((player, order) => Rooms.create(player, order)),
  moveEntry: manage(moveEntry),
  placeChest: manage(placeChest),
  removeRoom: manage(removeRoom),
  create: manage(create),
  change: manage(change),
  moveDoor: manage((player, order) => Lodgings.moveDoor(player, order)),
  end: manage(end),
  remove: manage(remove),
};
