// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { RESOURCE, limits, rent: settings } = require("./config.js");
const { Locale, report, refuse, refuseCount, inform, announce, coins, day } = require("./base.js");
const { inTurn } = require("./turns.js");
const Chest = require("./chest.js");
const Inside = require("./inside.js");
const Keys = require("./keys.js");
const Lodgings = require("./lodgings.js");
const Log = require("./log.js");
const Purse = require("./purse.js");
const Rent = require("./rent.js");
const Rules = require("./rules.js");
const Tenancies = require("./tenancies.js");

const Characters = Core.service("characters");
const Chronicle = Core.service("chronicle", ["add"]);
const Db = Core.service("db");

const LEASES = "leases";
const LEFT = "left";
const ARREARS = "arrears";
const EVICTED = "evicted";

const reminded = new Set();
let onChange = () => {};

function inOrder(run) {
  return inTurn(LEASES, run);
}

function countsToLimit(characterId) {
  return Tenancies.rentedBy(characterId).filter(({ isLeaving }) => !isLeaving).length;
}

function writeChronicle(characterId, title) {
  if (!Core.has("chronicle")) return;
  Promise.resolve(Chronicle.add(characterId, { module: RESOURCE, kind: "home", key: "chronicle.first", values: { title }, mark: "first" })).catch(report);
}

async function open(character, lodging) {
  const now = Date.now();
  const row = await Db.query("INSERT INTO rw_housing_tenancy (lodging_id, open_lodging_id, lodging_title, character_id, rent, started_at, paid_until) VALUES (?, ?, ?, ?, ?, ?, ?)", [
    lodging.id, lodging.id, lodging.title, character.id, lodging.rent, now, now,
  ]);
  const { id: lodgingId, title, rent } = lodging;
  return { id: Number(row.insertId), lodgingId, title, characterId: character.id, rent, weeks: 0, paidUntil: now, arrearsSince: null, isLeaving: false, keys: [] };
}

async function payFirstWeek(draft) {
  try {
    const tenancy = await Rent.payWeek(draft);
    if (tenancy) return tenancy;
  } catch (err) {
    Tenancies.put(draft);
    throw err;
  }
  await Db.query("DELETE FROM rw_housing_tenancy WHERE id = ?", [draft.id]);
  return refuse("lease.noMoney");
}

function rent(player, character, { id, rent: seenRent }) {
  return inOrder(async () => {
    const lodging = Lodgings.demand(id);
    if (!Lodgings.isAt(player, lodging)) refuse("door.left");
    if (Tenancies.of(id)) refuse("lease.taken");
    if (seenRent !== lodging.rent) refuse("lease.rentChanged");
    if (countsToLimit(character.id) >= limits.perCharacter) refuseCount("lease.limit", limits.perCharacter);
    if (!(await Rules.mayRent(player, character.id))) refuse("lease.notForYou");
    const tenancy = await payFirstWeek(await open(character, lodging));
    console.info(`[${RESOURCE}] Character ${character.id} rents lodging ${id} "${lodging.title}" for ${lodging.rent}, tenancy ${tenancy.id}`);
    await Log.write(id, character.id, "rented", coins(lodging.rent));
    writeChronicle(character.id, lodging.title);
    announce("rented", { characterId: character.id, lodgingId: id, tenancyId: tenancy.id, title: lodging.title, rent: lodging.rent });
    return Locale.text("lease.rented", { title: lodging.title });
  });
}

function pay(player, character, { id }) {
  return inOrder(async () => {
    const tenancy = Keys.demandOwn(character, id);
    if (tenancy.isLeaving) refuse("lease.leaving");
    if (tenancy.paidUntil > Date.now() + settings.aheadWeeks * settings.weekMs) refuse("lease.farAhead");
    const paid = (await Rent.payWeek(tenancy)) ?? refuse("lease.noMoney");
    return Locale.text("lease.paid", { day: day(paid.paidUntil) });
  });
}

function give(player, character, { id, isLeaving: wanted }) {
  return inOrder(async () => {
    const tenancy = Keys.demandOwn(character, id);
    const isLeaving = wanted === true;
    if (!isLeaving && countsToLimit(character.id) >= limits.perCharacter && tenancy.isLeaving) refuseCount("lease.limit", limits.perCharacter);
    await Db.query("UPDATE rw_housing_tenancy SET is_leaving = ? WHERE id = ?", [isLeaving ? 1 : 0, tenancy.id]);
    Tenancies.change(tenancy, { isLeaving });
    await Log.write(id, character.id, isLeaving ? "notice" : "stays");
    return Locale.text(isLeaving ? "lease.notice" : "lease.stays", { title: tenancy.title, day: day(tenancy.paidUntil) });
  });
}

function endText({ title, reason, note, hasGoods }) {
  return [Locale.text(`ended.${reason}`, { title, note }), hasGoods ? Locale.text("ended.goods") : ""].filter(Boolean).join(" ");
}

function refundFor({ rent: price, paidUntil }, reason, endedAt) {
  if (reason !== EVICTED || !settings.refundsOnEviction) return 0;
  const share = Math.max(0, paidUntil - endedAt) / settings.weekMs;
  return Math.floor(price * share);
}

async function payBack({ id, characterId, title }, amount) {
  if (amount === 0) return;
  await Purse.refund(characterId, id, amount, Locale.text("rent.refund", { title }));
  await Db.query("UPDATE rw_housing_tenancy SET refund_due = 0 WHERE id = ?", [id]);
}

function payOwed() {
  return inOrder(async () => {
    const rows = await Db.query("SELECT id, character_id, lodging_title, refund_due FROM rw_housing_tenancy WHERE refund_due > 0");
    for (const row of rows) {
      const tenancy = { id: Number(row.id), characterId: Number(row.character_id), title: String(row.lodging_title) };
      await payBack(tenancy, Number(row.refund_due)).catch(report);
    }
  });
}

async function releaseGoods(tenancy) {
  try {
    return await Chest.release(tenancy.id);
  } catch (err) {
    report(err);
    return false;
  }
}

async function end(tenancy, reason, { actorId = tenancy.characterId, note = "" } = {}) {
  const endedAt = Date.now();
  const refund = refundFor(tenancy, reason, endedAt);
  await Db.query("UPDATE rw_housing_tenancy SET ended_at = ?, open_lodging_id = NULL, end_reason = ?, end_note = ?, refund_due = ? WHERE id = ? AND ended_at IS NULL", [endedAt, reason, note, refund, tenancy.id]);
  Tenancies.drop(tenancy);
  Inside.turnOut(Inside.within(tenancy.lodgingId), "inside.ended", { title: tenancy.title });
  await payBack(tenancy, refund).catch(report);
  const hasGoods = await releaseGoods(tenancy);
  await Db.query("DELETE FROM rw_housing_key WHERE tenancy_id = ?", [tenancy.id]).catch(report);
  console.info(`[${RESOURCE}] Tenancy ${tenancy.id} of character ${tenancy.characterId} in lodging ${tenancy.lodgingId} ended: ${reason}`);
  await Log.write(tenancy.lodgingId, actorId, `ended:${reason}`, note);
  announce("ended", { characterId: tenancy.characterId, lodgingId: tenancy.lodgingId, tenancyId: tenancy.id, reason });
  const player = Characters.playerOf(tenancy.characterId);
  if (player) {
    inform(player, endText({ title: tenancy.title, reason, note, hasGoods }), "warning");
    await Db.query("UPDATE rw_housing_tenancy SET is_told = 1 WHERE id = ?", [tenancy.id]);
  }
  onChange(tenancy.lodgingId);
}

function evict(lodgingId, actorId, note) {
  return inOrder(async () => {
    const tenancy = Tenancies.of(lodgingId) ?? refuse("staff.isFree");
    await end(tenancy, EVICTED, { actorId, note });
    return Locale.text("staff.ended", { title: tenancy.title });
  });
}

function graceEnd({ arrearsSince }) {
  return arrearsSince + settings.graceMs;
}

function arrearsText(tenancy) {
  return Locale.text("lease.arrears", { title: tenancy.title, coins: coins(tenancy.rent), day: day(graceEnd(tenancy)) });
}

async function fallBehind(tenancy) {
  const arrearsSince = Date.now();
  await Db.query("UPDATE rw_housing_tenancy SET arrears_since = ? WHERE id = ?", [arrearsSince, tenancy.id]);
  const latest = Tenancies.change(tenancy, { arrearsSince });
  inform(Characters.playerOf(tenancy.characterId), arrearsText(latest), "warning");
  onChange(tenancy.lodgingId);
}

async function finishSigning(draft) {
  if ((await Rent.settle(draft)).weeks > 0) return;
  await Db.query("DELETE FROM rw_housing_tenancy WHERE id = ? AND weeks = 0", [draft.id]);
  Tenancies.drop(draft);
  console.warn(`[${RESOURCE}] Tenancy ${draft.id} was never paid for, lodging ${draft.lodgingId} is free again`);
  onChange(draft.lodgingId);
}

async function collect(before) {
  let tenancy = Tenancies.current(before);
  if (tenancy?.weeks === 0) return finishSigning(tenancy);
  while (tenancy && tenancy.paidUntil <= Date.now()) {
    if (tenancy.isLeaving) return end(tenancy, LEFT);
    const paid = await Rent.payWeek(tenancy);
    if (!paid) {
      if (tenancy.arrearsSince === null) return fallBehind(tenancy);
      return graceEnd(tenancy) <= Date.now() ? end(tenancy, ARREARS) : undefined;
    }
    tenancy = paid;
    inform(Characters.playerOf(paid.characterId), Locale.text("lease.charged", { title: paid.title, coins: coins(paid.rent), day: day(paid.paidUntil) }));
    onChange(paid.lodgingId);
  }
  return undefined;
}

async function remind(tenancy) {
  const mark = `${tenancy.id}:${tenancy.weeks}`;
  const player = Characters.playerOf(tenancy.characterId);
  if (!player || tenancy.isLeaving || tenancy.arrearsSince !== null || reminded.has(mark)) return;
  if (tenancy.paidUntil - Date.now() > settings.remindMs || (await Purse.chooseSource(tenancy.characterId, player, tenancy.rent))) return;
  reminded.add(mark);
  inform(player, Locale.text("lease.reminder", { title: tenancy.title, coins: coins(tenancy.rent), day: day(tenancy.paidUntil) }), "warning");
}

async function tick() {
  for (const tenancy of Tenancies.all()) {
    try {
      await inOrder(() => collect(tenancy));
      const latest = Tenancies.current(tenancy);
      if (latest) await remind(latest);
    } catch (err) {
      report(err);
    }
  }
}

async function tellEnded(player, characterId) {
  const rows = await Db.query("SELECT id, lodging_title, end_reason, end_note FROM rw_housing_tenancy WHERE character_id = ? AND ended_at IS NOT NULL AND is_told = 0 ORDER BY id", [characterId]);
  if (!rows.length) return;
  const [goods] = await Db.query("SELECT COUNT(*) AS amount FROM rw_housing_item WHERE character_id = ? AND tenancy_id IS NULL", [characterId]);
  for (const row of rows) {
    inform(player, endText({ title: String(row.lodging_title), reason: String(row.end_reason), note: String(row.end_note), hasGoods: Number(goods.amount) > 0 }), "warning");
    await Db.query("UPDATE rw_housing_tenancy SET is_told = 1 WHERE id = ?", [Number(row.id)]);
  }
}

async function welcome(player, characterId) {
  await tellEnded(player, characterId);
  for (const tenancy of Tenancies.rentedBy(characterId)) {
    if (tenancy.arrearsSince === null) await remind(tenancy);
    else inform(player, arrearsText(tenancy), "warning");
  }
}

module.exports = { setUp: (run) => (onChange = run), inOrder, countsToLimit, rent, pay, give, evict, payOwed, graceEnd, tick, welcome };
