// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { permission, hand, counters: settings } = require("./config.js");
const { Locale, refuse } = require("./base.js");
const Counters = require("./counters.js");
const Hand = require("./hand.js");
const Items = require("./items.js");
const Near = require("./near.js");
const Purse = require("./purse.js");
const Stock = require("./stock.js");
const Till = require("./till.js");

const Permissions = Core.service("permissions", ["can"]);

async function mayManage(player) {
  return Core.has("permissions") && (await Permissions.can(player, permission)) === true;
}

function people(player, character) {
  return { near: Near.around(player, character.id), metres: hand.metres };
}

function waiting(player, character, { name }) {
  return { name };
}

function describeSide({ name, goods, coins, isConfirmed }) {
  return { name, coins, isConfirmed, goods: [...goods].map(([item, amount]) => ({ item, name: Items.nameOf(item), amount })) };
}

function plain(rows) {
  return rows.map(({ item, name, amount }) => ({ item, name, amount }));
}

async function trade(player, character) {
  const [bag, cash] = await Promise.all([Items.carried(player), Purse.cash(player)]);
  const session = Hand.sessionOf(character.id) ?? refuse("hand.over");
  const isFirst = session.sides[0].characterId === character.id;
  const [me, other] = isFirst ? session.sides : [...session.sides].reverse();
  return {
    me: describeSide(me),
    other: describeSide(other),
    bag: plain(bag),
    cash,
    revision: session.revision,
    settleMs: Math.max(0, session.changedAt + hand.settleMs - Date.now()),
    maxCoins: hand.maxCoins,
  };
}

function describeGoods({ id, item, price, amount }) {
  return { id, item, name: Items.nameOf(item), price, amount };
}

async function shop(player, character, { counterId }) {
  const counter = Counters.demand(counterId);
  const [goods, cash, balance, owners] = await Promise.all([
    Stock.list(counterId),
    Purse.cash(player),
    settings.takesAccount ? Purse.balance(player) : null,
    Counters.ownerNames([counter]),
  ]);
  return { title: counter.title, owner: owners.get(counter.id), goods: goods.filter(({ amount }) => amount > 0).map(describeGoods), cash, balance };
}

async function keeper(player, character, { counterId }) {
  const counter = Counters.demand(counterId);
  const [goods, bag, till, owners] = await Promise.all([
    Stock.list(counterId),
    Items.carried(player),
    Till.amount(counterId),
    Counters.ownerNames([counter]),
  ]);
  return {
    title: counter.title,
    owner: owners.get(counter.id),
    goods: goods.map(describeGoods),
    bag: plain(bag),
    till,
    feePercent: settings.feePercent,
    maxPrice: settings.maxPrice,
    maxPieces: settings.maxPieces,
  };
}

async function staff(player, character) {
  const all = Counters.all();
  const owners = await Counters.ownerNames(all);
  const rows = await Promise.all(all.map(async ({ id, title, place }) => {
    const goods = await Stock.list(id);
    return { id, title, owner: owners.get(id), area: place.area, pieces: goods.reduce((sum, { amount }) => sum + amount, 0), till: await Till.amount(id) };
  }));
  return { counters: rows, near: [{ id: character.id, name: character.name }, ...Near.around(player, character.id)], jobs: Counters.jobs() };
}

const VIEWS = { people, waiting, trade, shop, keeper, staff };

async function read(player, character, view) {
  return { mode: view.mode, ...(await VIEWS[view.mode](player, character, view)) };
}

module.exports = { mayManage, read, codes: () => ({ locale: Locale.code, texts: Locale.table("page.") }) };
