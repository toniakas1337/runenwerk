// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { RESOURCE, tournament: rules } = require("./config.js");
const { refuse, clean } = require("./base.js");
const { houseOf } = require("./houses.js");
const { changed } = require("./signal.js");
const Bouts = require("./bouts.js");
const Crowd = require("./crowd.js");
const Herald = require("./herald.js");
const Rewards = require("./rewards.js");
const Store = require("./store.js");

const Characters = Core.service("characters");

const SIGNUP = "signup";
const RUNNING = "running";
const FINISHED = "finished";
const CANCELLED = "cancelled";
const TITLE_MIN = 3;
const TITLE_MAX = 60;

let current = null;

function isSignup() {
  return current?.status === SIGNUP;
}

function isRunning() {
  return current?.status === RUNNING;
}

function log(text) {
  console.info(`[${RESOURCE}] Tournament ${current.id}: ${text}`);
}

function change(next) {
  current = next;
  changed();
}

function entryOf(characterId) {
  return current?.entries.find(({ id }) => id === characterId) ?? null;
}

async function finish() {
  const { winner } = Bouts.final(current.bouts);
  const endedAt = Date.now();
  await Store.close(current.id, FINISHED, winner, endedAt);
  change({ ...current, status: FINISHED, winner, endedAt });
  log(winner === null ? "ended without a winner" : `won by character ${winner}`);
  Herald.finished(current);
  Rewards.won(current);
  Events.emit("rw:club:evening", {
    tournamentId: current.id,
    title: current.title,
    winner,
    characterIds: current.entries.map(({ id }) => id),
  });
}

async function advance(next) {
  const before = current;
  const out = new Set(next.entries.filter(({ isOut }) => isOut).map(({ id }) => id));
  const bouts = Bouts.callNext(Bouts.settle(next.bouts, out), rules.boutsAtOnce, Date.now() + rules.boutTime);
  await Store.saveBouts(next.id, bouts.filter((bout) => !before.bouts.includes(bout)));
  change({ ...next, bouts });
  Herald.progress(before, current);
  if (Bouts.isOver(bouts)) await finish();
}

async function open({ player, character }, data) {
  if (isSignup() || isRunning()) refuse("evening.alreadyOpen");
  const title = clean(data.title);
  if (title.length < TITLE_MIN || title.length > TITLE_MAX) refuse("evening.title", { min: TITLE_MIN, max: TITLE_MAX });
  const place = Crowd.locate(player);
  if (!place) refuse("evening.noPlace");
  const leader = { id: character.id, name: character.name };
  const fresh = { title, leader, place, status: SIGNUP, winner: null, openedAt: Date.now(), startedAt: 0, endedAt: 0, entries: [], bouts: [] };
  change({ ...fresh, id: await Store.create(fresh) });
  log(`opened by ${character.name} (${character.id})`);
  Herald.opened(current);
}

async function sign({ player, character }) {
  if (!isSignup()) refuse("evening.noSignup");
  if (entryOf(character.id)) refuse("evening.alreadySigned");
  if (character.id === current.leader.id) refuse("evening.leaderSigns");
  if (!Crowd.isAt(player, current.place, rules.radius)) refuse("evening.tooFar");
  if (current.entries.length >= rules.maxPlayers) refuse("evening.full");
  const entry = { id: character.id, name: character.name, house: await houseOf(character.id), isOut: false };
  await Store.addEntry(current.id, entry);
  change({ ...current, entries: [...current.entries, entry] });
}

async function dropOut(characterId) {
  await Store.markOut(current.id, characterId);
  await advance({ ...current, entries: current.entries.map((entry) => (entry.id === characterId ? { ...entry, isOut: true } : entry)) });
}

async function withdraw({ character }) {
  const entry = entryOf(character.id);
  if (!entry || entry.isOut || !(isSignup() || isRunning())) refuse("evening.notSigned");
  if (isRunning()) {
    await dropOut(character.id);
    return;
  }
  await Store.removeEntries(current.id, [character.id]);
  change({ ...current, entries: current.entries.filter(({ id }) => id !== character.id) });
}

async function start() {
  if (!isSignup()) refuse("evening.noSignup");
  const here = current.entries.filter(({ id }) => Characters.playerOf(id));
  if (here.length < rules.minPlayers) refuse("evening.tooFew", { min: rules.minPlayers, count: here.length });
  const missing = current.entries.filter((entry) => !here.includes(entry));
  const bouts = Bouts.draw(here.map(({ id }) => id));
  const next = { ...current, status: RUNNING, startedAt: Date.now(), entries: here, bouts };
  await Store.removeEntries(next.id, missing.map(({ id }) => id));
  await Store.clearBouts(next.id);
  await Store.saveBouts(next.id, bouts);
  await Store.begin(next.id, next.startedAt);
  log(`${here.length} players drawn`);
  Herald.drawn(next);
  Rewards.tookPart(next);
  await advance(next);
}

async function abandon(key) {
  const state = current;
  await Store.close(state.id, CANCELLED, null, Date.now());
  log(`cancelled (${key})`);
  change(null);
  Herald.cancelled(state, key);
  change(await Store.load());
}

async function cancel() {
  if (!isSignup() && !isRunning()) refuse("evening.nothing");
  await abandon("evening.cancelled");
}

async function update(bout) {
  await advance({ ...current, bouts: Bouts.replace(current.bouts, bout) });
}

async function decide({ character }, { tournamentId, round, slot, winner }) {
  const bout = isRunning() && current.id === tournamentId ? Bouts.find(current.bouts, round, slot) : null;
  if (!bout || !Bouts.isActive(bout)) refuse("bout.gone");
  if (bout.a === character.id || bout.b === character.id) refuse("bout.ownBout");
  if (winner !== null && winner !== bout.a && winner !== bout.b) refuse("bout.gone");
  log(`round ${round}, bout ${slot + 1} decided by ${character.name} (${character.id}), winner ${winner ?? "nobody"}`);
  await update(Bouts.end(bout, winner, winner === null ? "void" : "decided"));
}

function afterDraw(bout) {
  const draws = bout.draws + 1;
  const isEnough = draws >= rules.maxDraws;
  return { ...bout, draws, status: isEnough ? Bouts.LATE : Bouts.CALLED, dueAt: Date.now() + (isEnough ? rules.decideTime : rules.boutTime) };
}

async function duelEnded({ a, b, outcome, winner }) {
  if (!isRunning() || a === b) return;
  const bout = current.bouts.find((one) => Bouts.isActive(one) && [one.a, one.b].includes(a) && [one.a, one.b].includes(b));
  if (!bout) return;
  if (outcome === "draw") await update(afterDraw(bout));
  else if (winner === a || winner === b) await update(Bouts.end(bout, winner, outcome));
}

async function resume() {
  current = await Store.load();
  if (!isRunning()) return;
  if (Date.now() - current.startedAt > rules.staleTime) {
    await abandon("evening.stale");
    return;
  }
  const dueAt = Date.now() + rules.resumeTime + rules.boutTime;
  current = { ...current, bouts: current.bouts.map((bout) => (Bouts.isActive(bout) ? { ...bout, status: Bouts.CALLED, dueAt } : bout)) };
  log(`goes on after a restart with ${current.entries.length} players`);
  await advance(current);
}

module.exports = {
  TITLE_MAX,
  read: () => current,
  isSignup,
  isRunning,
  entryOf,
  open,
  sign,
  withdraw,
  start,
  cancel,
  abandon,
  decide,
  dropOut,
  duelEnded,
  update,
  finish,
  resume,
};
