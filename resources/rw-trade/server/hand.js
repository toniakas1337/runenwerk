// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const { hand } = require("./config.js");
const { Locale, Refusal, report, refuse, plays, inform, announce, wholeAmount } = require("./base.js");
const Exchange = require("./exchange.js");
const Invites = require("./invites.js");
const Items = require("./items.js");
const Ledger = require("./ledger.js");
const Near = require("./near.js");
const Purse = require("./purse.js");

const WATCH_MS = 1000;

const sessions = new Map();
const links = new Map();
let windows = null;
let lastId = 0;

function sessionOf(characterId) {
  return sessions.get(links.get(characterId)) ?? null;
}

function isBusy(characterId) {
  return links.has(characterId) || Invites.has(characterId);
}

function demand(characterId) {
  const session = sessionOf(characterId);
  if (!session) refuse("hand.over");
  if (session.isRunning) refuse("hand.running");
  return session;
}

function store(session) {
  sessions.set(session.id, session);
  return session;
}

function change(session, characterId, patch) {
  const sides = session.sides.map((side) => ({ ...side, ...(side.characterId === characterId ? patch : {}), isConfirmed: false }));
  return store({ ...session, sides, revision: session.revision + 1, changedAt: Date.now() });
}

function start(from, to) {
  lastId += 1;
  const sides = [from, to].map((side) => ({ ...side, goods: new Map(), coins: 0, isConfirmed: false }));
  store({ id: lastId, sides, revision: 1, changedAt: Date.now(), isRunning: false });
  for (const { characterId } of sides) links.set(characterId, lastId);
}

function end(session) {
  sessions.delete(session.id);
  for (const { characterId } of session.sides) if (links.get(characterId) === session.id) links.delete(characterId);
}

function refreshBoth(session) {
  return Promise.all(session.sides.map(({ player }) => windows.refresh(player, "").catch(report)));
}

function cancel(characterId, key) {
  const session = sessionOf(characterId);
  if (!session || session.isRunning) return;
  end(session);
  const [me, other] = session.sides[0].characterId === characterId ? session.sides : [...session.sides].reverse();
  windows.close(me.player);
  windows.close(other.player);
  inform(other.player, Locale.text(key, { name: me.name }), "warning");
}

function invite(player, character, order) {
  const to = Invites.partner(player, character, order.to);
  if (links.has(character.id)) refuse("hand.pending");
  if (links.has(to.characterId)) refuse("hand.partnerBusy", { name: to.name });
  const from = { player, characterId: character.id, name: character.name };
  const asked = Invites.add(from, to);
  answer(asked).catch(report);
  return { mode: "waiting", name: to.name };
}

async function answer(asked) {
  const { from, to } = asked;
  try {
    if (!(await Invites.settle(asked))) return;
    if (links.has(from.characterId) || links.has(to.characterId)) refuse("hand.partnerBusy", { name: to.name });
    start(from, to);
    await Promise.all([from, to].map(({ player }) => windows.show(player, { mode: "trade" })));
  } catch (err) {
    if (!(err instanceof Refusal)) report(err);
    const session = sessionOf(from.characterId);
    if (session) endForBoth(session, "failed");
    else turnAway(from.player, err);
  }
}

function turnAway(player, err) {
  windows.close(player);
  inform(player, err instanceof Refusal ? err.message : Locale.text("failed"), "warning");
}

function withdraw(player, character) {
  Invites.withdraw(character.id);
  return { mode: "people" };
}

async function put(player, character, { item, amount }) {
  const info = (typeof item === "string" && !Items.isBlocked(item) && Items.describe(item)) || refuse("hand.notForTrade");
  const held = await Items.count(player, info.item);
  const session = demand(character.id);
  const wanted = wholeAmount(amount, 0, held, "hand.notSoMany", { name: info.name });
  const mine = session.sides.find((side) => side.characterId === character.id);
  const others = [...mine.goods].filter(([id]) => id !== info.item);
  if (wanted > 0 && others.length >= hand.maxGoods) refuse("hand.tableFull", { max: hand.maxGoods });
  const isKnown = mine.goods.has(info.item);
  const goods = isKnown ? [...mine.goods].map(([id, count]) => [id, id === info.item ? wanted : count]) : [...others, [info.item, wanted]];
  await refreshBoth(change(session, character.id, { goods: new Map(goods.filter(([, count]) => count > 0)) }));
}

async function coins(player, character, { amount }) {
  const cash = await Purse.cash(player);
  const session = demand(character.id);
  if (amount > hand.maxCoins) refuse("hand.tooManyCoins", { max: hand.maxCoins });
  await refreshBoth(change(session, character.id, { coins: wholeAmount(amount, 0, cash, "hand.noMoney") }));
}

function piecesOf([first, second]) {
  const from = (giver, taker) => [
    ...[...giver.goods].map(([item, amount]) => ({ from: giver, to: taker, item, amount })),
    ...(giver.coins > 0 ? [{ from: giver, to: taker, item: Purse.COINS, amount: giver.coins }] : []),
  ];
  return [...from(first, second), ...from(second, first)];
}

async function checkHeld({ from, item, amount }) {
  const held = item === Purse.COINS ? await Purse.cash(from.player) : await Items.count(from.player, item);
  if (held < amount) refuse(item === Purse.COINS ? "hand.coinsGone" : "hand.goodsGone", { name: from.name });
}

async function checkRoom({ to, item, amount }) {
  if (item === Purse.COINS) return;
  const room = (await Items.room(to.player, item)) + (to.goods.get(item) ?? 0);
  if (room < amount) refuse("hand.noRoom", { name: to.name, item: Items.nameOf(item) });
}

function checkSides([first, second]) {
  const areThere = [first, second].every(({ player, characterId }) => plays(player, characterId));
  if (!areThere || !Near.isNear(first.player, second.player)) refuse("hand.apart");
}

async function exchange({ sides }) {
  const [first, second] = sides;
  const pieces = piecesOf(sides);
  checkSides(sides);
  for (const piece of pieces) await checkHeld(piece);
  for (const piece of pieces) await checkRoom(piece);
  const dealId = await Ledger.openDeal(first.characterId, second.characterId, pieces);
  checkSides(sides);
  const result = await Exchange.run(pieces);
  await Ledger.closeDeal(dealId, result.isDone).catch(report);
  if (!result.isDone) {
    const { piece, reason } = result;
    if (reason === "missing") refuse(piece.item === Purse.COINS ? "hand.coinsGone" : "hand.goodsGone", { name: piece.from.name });
    refuse("hand.noRoom", { name: piece.to.name, item: piece.item === Purse.COINS ? Locale.text("coinsName") : Items.nameOf(piece.item) });
  }
  announce("exchanged", {
    dealId,
    sides: sides.map(({ characterId, goods, coins: amount }) => ({ characterId, coins: amount, goods: [...goods].map(([item, count]) => ({ item, amount: count })) })),
  });
}

function isAtTable({ player, characterId }) {
  return plays(player, characterId) && windows.of(player)?.mode === "trade";
}

function reopen(session, text) {
  const next = store({ ...change(session, 0, {}), isRunning: false });
  if (!next.sides.every(isAtTable)) {
    end(next);
    for (const { player } of next.sides) {
      windows.close(player);
      inform(player, text, "error");
    }
    return Promise.resolve();
  }
  return Promise.all(next.sides.map(({ player }) => windows.refuse(player, text).catch(report)));
}

async function finish(session) {
  const running = store({ ...session, isRunning: true });
  try {
    await exchange(running);
    end(running);
    for (const { player } of running.sides) windows.finish(player, Locale.text("hand.done"));
  } catch (err) {
    if (!(err instanceof Refusal)) report(err);
    await reopen(running, err instanceof Refusal ? err.message : Locale.text("failed"));
  }
}

async function confirm(player, character, { revision, isConfirmed }) {
  const session = demand(character.id);
  if (isConfirmed !== true) {
    const sides = session.sides.map((side) => (side.characterId === character.id ? { ...side, isConfirmed: false } : side));
    await refreshBoth(store({ ...session, sides }));
    return;
  }
  if (revision !== session.revision) refuse("hand.changed");
  if (Date.now() - session.changedAt < hand.settleMs) refuse("hand.lookAgain");
  if (!piecesOf(session.sides).length) refuse("hand.empty");
  const sides = session.sides.map((side) => (side.characterId === character.id ? { ...side, isConfirmed: true } : side));
  const next = store({ ...session, sides });
  if (sides.every((side) => side.isConfirmed)) await finish(next);
  else await refreshBoth(next);
}

function watch() {
  const now = Date.now();
  for (const session of [...sessions.values()]) {
    if (session.isRunning) continue;
    const [first, second] = session.sides;
    if (!Near.isNear(first.player, second.player)) endForBoth(session, "hand.apart");
    else if (now - session.changedAt > hand.idleMs) endForBoth(session, "hand.idle");
  }
}

function endForBoth(session, key) {
  end(session);
  for (const { player } of session.sides) {
    windows.close(player);
    inform(player, Locale.text(key), "warning");
  }
}

function leave(characterId) {
  Invites.leave(characterId);
  cancel(characterId, "hand.left");
}

function setUp(shared) {
  windows = shared;
  setInterval(() => {
    try {
      watch();
    } catch (err) {
      report(err);
    }
  }, WATCH_MS);
}

module.exports = { setUp, isBusy, sessionOf, invite, withdraw, put, coins, confirm, cancel, leave };
