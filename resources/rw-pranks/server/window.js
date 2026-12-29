// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { RESOURCE, staff } = require("./config.js");
const { Locale, refuse, send } = require("./base.js");
const Detention = require("./detention.js");
const Goods = require("./goods.js");
const Place = require("./place.js");
const Pranks = require("./pranks.js");
const Shop = require("./shop.js");
const Spots = require("./spots.js");
const Traps = require("./traps.js");
const View = require("./view.js");

const Characters = Core.service("characters");
const Permissions = Core.service("permissions", ["can"]);

const opened = new Map();

function demandCharacter(player) {
  return Characters.active(player) ?? refuse("noCharacter");
}

async function isStaff(player) {
  return Core.has("permissions") && (await Permissions.can(player, staff.permission)) === true;
}

async function demandStaff(player) {
  if (!(await isStaff(player))) refuse("staff.forbidden");
}

function show(player, character, view) {
  if (!Characters.isActive(player, character.id)) return;
  opened.set(player.id, { characterId: character.id, mode: view.mode });
  send(player, "rw-pranks:open", { locale: Locale.code, texts: Locale.table("page."), view });
}

function shut(player) {
  if (opened.delete(player.id)) send(player, "rw-pranks:close", {});
  Detention.pause(player);
}

async function openBook(player) {
  const character = demandCharacter(player);
  show(player, character, await View.book(player, character));
}

async function openStaff(player) {
  const character = demandCharacter(player);
  await demandStaff(player);
  show(player, character, View.office(player));
}

async function openSpot(player, kind) {
  const character = demandCharacter(player);
  if (!Spots.isAt(player, kind)) return;
  if (kind === Spots.SHOP) show(player, character, await View.shop(player));
  else show(player, character, { mode: "detention", duty: Detention.begin(player, character) });
}

function refresh(player, view, text = "") {
  if (opened.has(player.id)) send(player, "rw-pranks:view", { view, text });
}

async function use(player, character, { id }) {
  const good = Goods.get(String(id ?? "")) ?? refuse("failed");
  await Pranks.use(player, good.id, () => Goods.take(player, good));
  shut(player);
}

async function buy(player, character, order) {
  const text = await Shop.buy(player, character, order);
  refresh(player, await View.shop(player), text);
}

async function polish(player, character) {
  const duty = Detention.polish(player, character);
  if (duty) refresh(player, { mode: "detention", duty });
  else shut(player);
}

async function place(player, character, { kind }) {
  await demandStaff(player);
  await Spots.add(player, String(kind ?? ""));
  refresh(player, View.office(player), Locale.text("staff.placed"));
}

async function remove(player, character, { id }) {
  await demandStaff(player);
  await Spots.remove(player, Number(id));
  refresh(player, View.office(player), Locale.text("staff.removed"));
}

async function clearTraps(player) {
  await demandStaff(player);
  const amount = Traps.clearAround(Place.locate(player), staff.clear);
  console.info(`[${RESOURCE}] ${amount} traps cleared by account ${player.accountId}`);
  refresh(player, View.office(player), amount ? Locale.plural("staff.cleared", amount) : Locale.text("staff.clean"));
}

const ORDERS = {
  book: { use },
  shop: { buy },
  detention: { polish },
  staff: { place, remove, clear: clearTraps },
};

async function order(player, data) {
  const session = opened.get(player.id);
  const character = Characters.active(player);
  if (!session || session.characterId !== character?.id) {
    shut(player);
    return;
  }
  const orders = ORDERS[session.mode];
  if (Object.hasOwn(orders, data.action)) await orders[data.action](player, character, data);
}

function leave(player) {
  if (opened.delete(player.id)) Detention.pause(player);
}

module.exports = { isStaff, openBook, openStaff, openSpot, order, shut, leave, isOpen: (player) => opened.has(player.id) };
