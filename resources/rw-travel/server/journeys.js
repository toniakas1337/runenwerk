// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { RESOURCE, trips: tripLimit } = require("./config.js");
const { Locale, report, safe, refuse, explain, isConnected, limitKey, send, inform } = require("./base.js");
const Effects = require("./effects.js");
const Known = require("./known.js");
const Ledger = require("./ledger.js");
const Rules = require("./rules.js");

const Chronicle = Core.service("chronicle", ["add"]);

const FLOO = "floo";
const CARRIAGE = "carriage";
const ARRIVED = 0;
const SNAP_CM = 500;
const LANDING_MS = 125000;

const trips = Core.limiter({ amount: tripLimit.amount, windowMs: tripLimit.windowMs });
const underway = new Map();

function wait(ms) {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function isTravelling(player) {
  return underway.has(player.id);
}

function bringBack({ player, homeWorld }) {
  if (homeWorld === null || !isConnected(player)) return;
  try {
    player.setVirtualWorld(homeWorld);
  } catch (err) {
    report(err);
  }
}

function release(entry) {
  if (underway.get(entry.player.id) !== entry) return;
  underway.delete(entry.player.id);
  bringBack(entry);
}

function leave(player) {
  const entry = player ? underway.get(player.id) : null;
  if (!entry) return;
  release(entry);
  send(player, "close");
}

function depart(entry) {
  const { player, trip } = entry;
  send(player, "depart", { kind: trip.kind, from: trip.from.title, to: trip.to.title, durationMs: trip.waitMs });
  if (trip.kind === FLOO) {
    Effects.leaveByFloo(player, trip.from.spot);
    return;
  }
  player.setVirtualWorld(trip.world);
  Effects.roll(player, trip.waitMs);
}

async function land({ player, trip }) {
  const { x, y, z, yaw } = trip.to.spot;
  let timer = null;
  const tooLate = new Promise((resolve) => {
    timer = setTimeout(() => resolve({ status: "timeout" }), LANDING_MS);
  });
  try {
    const { status } = await Promise.race([player.teleportAsync(x, y, z, { yaw, snapToGround: true, groundSnapDistance: SNAP_CM }), tooLate]);
    if (status === ARRIVED) return;
    console.warn(`[${RESOURCE}] The journey to place ${trip.to.id} "${trip.to.title}" ended with the status ${status}`);
  } finally {
    clearTimeout(timer);
  }
  refuse("journey.noArrival");
}

function remember(character, { kind, from, to }) {
  if (kind !== FLOO || !Core.has("chronicle")) return;
  const values = { from: from.title, to: to.title };
  safe(() => Chronicle.add(character.id, { module: RESOURCE, kind: "travel", key: "chronicle.firstFloo", values, mark: "firstFloo" }))();
}

function arrive(entry, character, journey) {
  const { player, trip } = entry;
  release(entry);
  if (trip.kind === FLOO) Effects.arriveByFloo(player, trip.to.spot);
  send(player, "arrive", { isDone: true });
  Ledger.finish(journey.id).catch(report);
  if (trip.kind === FLOO) Known.learn(player, character.id, trip.to).catch(report);
  remember(character, trip);
  safe(() =>
    Events.emit("rw:travel:arrived", {
      journeyId: journey.id,
      characterId: character.id,
      kind: trip.kind,
      from: { id: trip.from.id, title: trip.from.title },
      to: { id: trip.to.id, title: trip.to.title },
      price: trip.price,
    }),
  )();
}

async function giveUp(entry, journey, err) {
  if (underway.get(entry.player.id) === entry) send(entry.player, "arrive", { isDone: false });
  release(entry);
  inform(entry.player, explain(err), "warning");
  await Ledger.refund(entry.player, journey);
}

async function travel(entry, character, journey) {
  const { player, trip } = entry;
  try {
    if (underway.get(player.id) !== entry) refuse("journey.cancelled");
    depart(entry);
    await wait(trip.waitMs);
    if (underway.get(player.id) !== entry) refuse("journey.cancelled");
    await Rules.check(player, character, trip.from);
    await land(entry);
  } catch (err) {
    await giveUp(entry, journey, err);
    return;
  }
  arrive(entry, character, journey);
}

async function start(player, character, trip) {
  if (isTravelling(player)) refuse("journey.underway");
  const entry = { player, trip, homeWorld: trip.kind === CARRIAGE ? player.virtualWorld ?? 0 : null };
  underway.set(player.id, entry);
  try {
    await Rules.check(player, character, trip.from);
    if (!trips.allow(limitKey(player))) refuse("journey.tooMany", { amount: tripLimit.amount, minutes: tripLimit.minutes });
    const journey = await Ledger.charge(player, character, trip);
    travel(entry, character, journey).catch(report);
  } catch (err) {
    if (underway.get(player.id) === entry) underway.delete(player.id);
    throw err;
  }
}

function cleanUp() {
  for (const entry of [...underway.values()]) release(entry);
}

module.exports = { FLOO, CARRIAGE, isTravelling, start, leave, cleanUp };
