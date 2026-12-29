// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { tournament: rules } = require("./config.js");
const Bouts = require("./bouts.js");
const Herald = require("./herald.js");
const Tournament = require("./tournament.js");

const Characters = Core.service("characters");
const Groups = Core.service("groups");

const DUELIST = "duelist";

const awaySince = new Map();
let graceUntil = 0;

async function isInDuel(characterId) {
  const player = Characters.playerOf(characterId);
  return Boolean(player) && Groups.has(player, DUELIST);
}

async function isFighting({ a, b }) {
  const [first, second] = await Promise.all([a, b].map(isInDuel));
  return first && second;
}

function noteAway(now) {
  for (const { id, isOut } of Tournament.read().entries) {
    if (isOut || Characters.playerOf(id)) awaySince.delete(id);
    else if (!awaySince.has(id)) awaySince.set(id, now);
  }
}

function findGone(now) {
  const active = Tournament.read().bouts.filter(Bouts.isActive).flatMap(({ a, b }) => [a, b]);
  return active.find((id) => awaySince.has(id) && now - awaySince.get(id) >= rules.awayTime);
}

function lapse(bout, now) {
  if (bout.status === Bouts.CALLED) return { ...bout, status: Bouts.LATE, dueAt: now + rules.decideTime };
  if (bout.draws < rules.maxDraws) return Bouts.end(bout, null, "timeout");
  return Bouts.end(bout, Math.random() < 0.5 ? bout.a : bout.b, "lot");
}

async function checkBouts(now) {
  const due = Tournament.read().bouts.filter((bout) => Bouts.isActive(bout) && now >= bout.dueAt);
  for (const bout of due) {
    const mayWait = now < bout.dueAt + rules.overtime;
    if (mayWait && (await isFighting(bout))) continue;
    await Tournament.update(lapse(bout, now));
    if (!Tournament.isRunning()) return;
  }
}

async function tick() {
  const now = Date.now();
  if (Tournament.isSignup() && now - Tournament.read().openedAt > rules.signupTime) {
    await Tournament.abandon("evening.lapsed");
    return;
  }
  if (!Tournament.isRunning()) {
    awaySince.clear();
    return;
  }
  if (Bouts.isOver(Tournament.read().bouts)) {
    await Tournament.finish();
    return;
  }
  if (now < graceUntil) return;
  noteAway(now);
  const gone = findGone(now);
  if (gone === undefined) await checkBouts(now);
  else await Tournament.dropOut(gone);
}

function cameBack({ character }) {
  if (!Tournament.isRunning() || Tournament.entryOf(character.id)?.isOut !== false) return;
  const wasAway = awaySince.delete(character.id) || Date.now() < graceUntil;
  if (wasAway) Herald.welcomeBack(Tournament.read(), character.id);
}

async function resume() {
  graceUntil = Date.now() + rules.resumeTime;
  await Tournament.resume();
}

module.exports = { tick, cameBack, resume };
