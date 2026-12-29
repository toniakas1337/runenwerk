// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { CM_PER_METRE, kinds, limits, rent: rentSettings, keys: keySettings } = require("./config.js");
const { Locale, refuse, day, shortDay, locate, isSameArea } = require("./base.js");
const Chest = require("./chest.js");
const Inside = require("./inside.js");
const Items = require("./items.js");
const Lease = require("./lease.js");
const Lodgings = require("./lodgings.js");
const Log = require("./log.js");
const Near = require("./near.js");
const Purse = require("./purse.js");
const Rooms = require("./rooms.js");
const Rules = require("./rules.js");
const Staff = require("./staff.js");
const Stored = require("./stored.js");
const Tenancies = require("./tenancies.js");
const Way = require("./way.js");

const Characters = Core.service("characters");

const PAID = "paid";
const ARREARS = "arrears";
const LEAVING = "leaving";

const terms = { days: rentSettings.days, graceDays: rentSettings.graceDays };

async function namesOf(ids) {
  const rows = await Characters.names([...new Set(ids)]);
  const names = new Map(rows.map(({ id, name }) => [id, name]));
  return (id) => names.get(id) ?? Locale.text("unknown");
}

function kindName(kind) {
  return Locale.text(`kinds.${kind.id}`);
}

function describe({ id, title, kind, rent, place }) {
  return { id, title, kind: kindName(kind), rent, pieces: kind.pieces, keys: kind.keys, area: place.area };
}

function stateOf({ isLeaving, arrearsSince }) {
  if (arrearsSince !== null) return ARREARS;
  return isLeaving ? LEAVING : PAID;
}

function termsOf(tenancy) {
  const state = stateOf(tenancy);
  return { state, rent: tenancy.rent, until: day(state === ARREARS ? Lease.graceEnd(tenancy) : tenancy.paidUntil), isLeaving: tenancy.isLeaving };
}

function guestsOf(player, lodgingId, nameOf) {
  if (Inside.of(player)?.lodgingId !== lodgingId) return [];
  return Inside.within(lodgingId).filter(({ role }) => role === Inside.GUEST).map(({ characterId }) => nameOf(characterId));
}

function own(player, character, tenancy, nameOf) {
  const lodging = Lodgings.demand(tenancy.lodgingId);
  const isTenant = tenancy.characterId === character.id;
  const base = { ...describe(lodging), ...termsOf(tenancy), isTenant, tenant: nameOf(tenancy.characterId), canChest: Tenancies.mayUseChest(character.id, tenancy) };
  if (!isTenant) return base;
  return {
    ...base,
    canPay: !tenancy.isLeaving && tenancy.paidUntil <= Date.now() + rentSettings.aheadWeeks * rentSettings.weekMs,
    holders: tenancy.keys.map(({ characterId, canChest }) => ({ id: characterId, name: nameOf(characterId), canChest })),
    guests: guestsOf(player, lodging.id, nameOf),
  };
}

function idsOf(tenancy) {
  return [tenancy.characterId, ...tenancy.keys.map(({ characterId }) => characterId), ...Inside.within(tenancy.lodgingId).map(({ characterId }) => characterId)];
}

function freeOnes(player) {
  const here = locate(player);
  return Lodgings.all()
    .filter(({ id }) => !Tenancies.of(id))
    .map((lodging) => {
      const metres = here && isSameArea(here, lodging.place) ? Math.round(Math.hypot(here.x - lodging.place.x, here.y - lodging.place.y) / CM_PER_METRE) : null;
      return { ...describe(lodging), metres };
    })
    .sort((a, b) => (a.metres ?? Infinity) - (b.metres ?? Infinity) || a.title.localeCompare(b.title, Locale.code));
}

function goodsOf(rows) {
  return rows.map(({ id, item, amount }) => ({ id, name: Items.nameOf(item), amount }));
}

async function home(player, character) {
  const [stored, balance, cash] = await Promise.all([Stored.list(character.id), Purse.balance(character.id), Purse.cash(player)]);
  const tenancies = Tenancies.withAccess(character.id);
  const nameOf = await namesOf(tenancies.flatMap(idsOf));
  return {
    lodgings: tenancies.filter(Tenancies.current).map((tenancy) => own(player, character, tenancy, nameOf)).sort((a, b) => Number(b.isTenant) - Number(a.isTenant)),
    people: Near.people(player, character.id).map(({ character: person }) => ({ id: person.id, name: person.name })),
    metres: keySettings.metres,
    free: freeOnes(player),
    stored: goodsOf(stored),
    canFetch: Stored.canFetch(player),
    way: Way.to(player),
    balance,
    cash,
    terms,
  };
}

async function obstacleFor(player, characterId) {
  if (Lease.countsToLimit(characterId) >= limits.perCharacter) return Locale.plural("lease.limit", limits.perCharacter);
  return (await Rules.mayRent(player, characterId)) ? "" : Locale.text("lease.notForYou");
}

async function offer(player, character, { lodgingId }) {
  const [balance, cash, obstacle] = await Promise.all([Purse.balance(character.id), Purse.cash(player), obstacleFor(player, character.id)]);
  if (Tenancies.of(lodgingId)) refuse("lease.taken");
  return { ...describe(Lodgings.demand(lodgingId)), balance, cash, obstacle, terms, takesPouch: rentSettings.takesPouch };
}

async function chest(player, character) {
  const { tenancy, lodging } = Chest.demand(player, character);
  const [goods, bag] = await Promise.all([Chest.list(tenancy.id), Items.carried(player)]);
  return {
    title: lodging.title,
    goods: goodsOf(goods),
    bag: bag.map(({ item, name, amount }) => ({ item, name, amount })),
    used: goods.reduce((sum, { amount }) => sum + amount, 0),
    max: lodging.kind.pieces,
  };
}

function logText({ what, detail, characterId }, nameOf) {
  return Locale.text(`log.${what.replace(":", ".")}`, { name: nameOf(characterId), detail });
}

async function inspection(id) {
  const lodging = Lodgings.demand(id);
  const tenancy = Tenancies.of(id);
  const [goods, log] = await Promise.all([tenancy ? Chest.list(tenancy.id) : [], Log.list(id)]);
  const nameOf = await namesOf([...(tenancy ? idsOf(tenancy) : []), ...log.map(({ characterId }) => characterId)]);
  return {
    id,
    title: lodging.title,
    tenant: tenancy ? nameOf(tenancy.characterId) : "",
    holders: tenancy ? tenancy.keys.map(({ characterId }) => nameOf(characterId)) : [],
    inside: Inside.within(id).map(({ characterId }) => nameOf(characterId)),
    goods: goodsOf(goods),
    log: log.map((line) => ({ at: shortDay(line.at), text: logText(line, nameOf) })),
  };
}

async function staff(player, character, { inspected = 0 }) {
  const rights = await Staff.rights(player);
  if (!rights.canManage && !rights.canInspect) refuse("staff.notAllowed");
  const nameOf = await namesOf(Tenancies.all().map(({ characterId }) => characterId));
  return {
    ...rights,
    lodgings: Lodgings.all().map((lodging) => {
      const tenancy = Tenancies.of(lodging.id);
      const { title: room } = Rooms.demand(lodging.roomId);
      return { ...describe(lodging), room, tenancy: tenancy ? { ...termsOf(tenancy), tenant: nameOf(tenancy.characterId), holders: tenancy.keys.length } : null };
    }),
    rooms: Rooms.all().map(({ id, title, place, chest: box }) => ({ id, title, area: place.area, hasChest: box !== null, uses: Lodgings.usesOf(id) })),
    kinds: [...kinds.values()].map((kind) => ({ ...kind, name: kindName(kind) })),
    maxRent: rentSettings.max,
    inspection: rights.canInspect && Lodgings.get(inspected) ? await inspection(inspected) : null,
  };
}

const VIEWS = { home, offer, chest, staff };

async function read(player, character, view) {
  return { mode: view.mode, ...(await VIEWS[view.mode](player, character, view)) };
}

module.exports = { read, codes: () => ({ locale: Locale.code, texts: Locale.table("page.") }) };
