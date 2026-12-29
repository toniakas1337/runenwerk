// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const WAITING = "waiting";
const READY = "ready";
const CALLED = "called";
const LATE = "late";
const DONE = "done";

function shuffle(list) {
  return list
    .map((value) => ({ value, order: Math.random() }))
    .sort((a, b) => a.order - b.order)
    .map(({ value }) => value);
}

function spread(amount) {
  let order = [0];
  while (order.length < amount) order = [...order.map((slot) => slot * 2), ...order.map((slot) => slot * 2 + 1)];
  return order;
}

function blank(round, slot, a = null, b = null) {
  return { round, slot, a, b, winner: null, status: WAITING, result: null, draws: 0, dueAt: 0 };
}

function draw(characterIds) {
  const rounds = Math.ceil(Math.log2(characterIds.length));
  const first = 2 ** (rounds - 1);
  const drawn = shuffle(characterIds);
  const order = spread(first);
  const opening = Array.from({ length: first }, (_, slot) => blank(1, slot, drawn[slot], drawn[first + order.indexOf(slot)] ?? null));
  const later = Array.from({ length: rounds - 1 }, (_, index) => index + 2).flatMap((round) =>
    Array.from({ length: 2 ** (rounds - round) }, (_, slot) => blank(round, slot)),
  );
  return [...opening, ...later];
}

function sidesOf(bout, earlier) {
  if (bout.round === 1) return bout;
  const [a, b] = [0, 1].map((side) => earlier.find(({ round, slot }) => round === bout.round - 1 && slot === bout.slot * 2 + side));
  return a.status === DONE && b.status === DONE ? { a: a.winner, b: b.winner } : null;
}

function settleOne(bout, earlier, out) {
  if (bout.status === DONE) return bout;
  const sides = sidesOf(bout, earlier);
  if (!sides) return bout;
  const { a, b } = sides;
  const left = [a, b].filter((id) => id !== null && !out.has(id));
  if (left.length === 2) return bout.status === WAITING ? { ...bout, a, b, status: READY } : bout;
  const passed = a !== null && b !== null ? "walkover" : "bye";
  return { ...bout, a, b, status: DONE, winner: left[0] ?? null, result: left.length ? passed : "void" };
}

function settle(bouts, out) {
  return bouts.reduce((settled, bout) => [...settled, settleOne(bout, settled, out)], []);
}

function isActive({ status }) {
  return status === CALLED || status === LATE;
}

function callNext(bouts, atOnce, dueAt) {
  const free = atOnce - bouts.filter(isActive).length;
  const next = bouts.filter(({ status }) => status === READY).slice(0, Math.max(0, free));
  return bouts.map((bout) => (next.includes(bout) ? { ...bout, status: CALLED, dueAt } : bout));
}

function replace(bouts, bout) {
  return bouts.map((old) => (old.round === bout.round && old.slot === bout.slot ? bout : old));
}

function end(bout, winner, result) {
  return { ...bout, status: DONE, winner, result };
}

function find(bouts, round, slot) {
  return bouts.find((bout) => bout.round === round && bout.slot === slot) ?? null;
}

function final(bouts) {
  return bouts.at(-1) ?? null;
}

function isOver(bouts) {
  return final(bouts)?.status === DONE;
}

module.exports = { CALLED, LATE, DONE, draw, settle, callNext, isActive, replace, end, find, final, isOver };
