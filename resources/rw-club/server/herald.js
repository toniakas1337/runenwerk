// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { MINUTE_MS, tournament: rules } = require("./config.js");
const { Locale, run, inform, chat, chatAll } = require("./base.js");
const Bouts = require("./bouts.js");
const Crowd = require("./crowd.js");

const Characters = Core.service("characters");

const ROUNDS_FROM_END = ["final", "semifinal", "quarterfinal"];

function nameIn(state, id) {
  return state.entries.find((entry) => entry.id === id)?.name ?? "";
}

function roundName(state, round) {
  const key = ROUNDS_FROM_END[Bouts.final(state.bouts).round - round];
  return key ? Locale.text(`rounds.${key}`) : Locale.text("rounds.number", { number: round });
}

function tellCrowd(state, text) {
  for (const player of Crowd.around(state.place, rules.earshot)) chat(player, text);
}

function tell(characterId, text, kind) {
  inform(Characters.playerOf(characterId), text, kind);
}

function toMinutes(ms) {
  return Math.max(1, Math.round(ms / MINUTE_MS));
}

function namesOf(state, { a, b, winner }) {
  const loser = winner === a ? b : a;
  return { a: nameIn(state, a), b: nameIn(state, b), winner: nameIn(state, winner), loser: nameIn(state, loser) };
}

function callOne(state, bout, characterId) {
  const opponent = nameIn(state, characterId === bout.a ? bout.b : bout.a);
  tell(characterId, Locale.plural("bout.yourTurn", toMinutes(bout.dueAt - Date.now()), { opponent }));
}

function callBoth(state, bout, text) {
  tellCrowd(state, text);
  for (const id of [bout.a, bout.b]) callOne(state, bout, id);
}

async function late(state, bout) {
  const { a, b } = namesOf(state, bout);
  const text = Locale.text(bout.draws >= rules.maxDraws ? "bout.lateDraws" : "bout.lateTime", { a, b });
  const leader = Characters.playerOf(state.leader.id);
  const audience = leader ? [leader] : await Crowd.leadersAround(state.place, rules.earshot);
  for (const player of audience) inform(player, text, "warning");
  tellCrowd(state, Locale.text("bout.lateCrowd", { a, b }));
}

function done(state, bout) {
  if (bout === Bouts.final(state.bouts) && bout.winner !== null) return;
  if (bout.a === null && bout.b === null) return;
  const isPaired = bout.a !== null && bout.b !== null;
  const names = namesOf(state, bout);
  if (bout.result === "void" && !isPaired) tellCrowd(state, Locale.text("bout.result.alone", { name: names.a || names.b }));
  else tellCrowd(state, Locale.text(`bout.result.${bout.result}`, names));
}

function progress(before, state) {
  for (const bout of state.bouts) {
    const old = Bouts.find(before.bouts, bout.round, bout.slot);
    if (old === bout) continue;
    const { a, b } = namesOf(state, bout);
    if (bout.status === Bouts.DONE) done(state, bout);
    else if (bout.status === Bouts.LATE) run(() => late(state, bout));
    else if (bout.status === Bouts.CALLED && bout.draws > (old?.draws ?? 0)) callBoth(state, bout, Locale.text("bout.again", { a, b }));
    else if (bout.status === Bouts.CALLED) callBoth(state, bout, Locale.text("bout.called", { round: roundName(state, bout.round), a, b }));
  }
}

function opened({ title, leader }) {
  if (rules.tellsEveryone) chatAll(Locale.text("evening.opened", { title, leader: leader.name }));
}

function drawn(state) {
  tellCrowd(state, Locale.plural("evening.drawn", state.entries.length, { title: state.title }));
}

function finished(state) {
  const { title, winner } = state;
  const text = winner === null ? Locale.text("evening.noWinner", { title }) : Locale.text("evening.won", { title, winner: nameIn(state, winner) });
  if (rules.tellsEveryone) chatAll(text);
  else tellCrowd(state, text);
  if (winner !== null) tell(winner, Locale.text("evening.youWon", { title }), "success");
}

function cancelled(state, key) {
  const text = Locale.text(key, { title: state.title });
  tellCrowd(state, text);
  for (const { id, isOut } of state.entries) if (!isOut) tell(id, text, "warning");
}

function welcomeBack(state, characterId) {
  const bout = state.bouts.find((one) => Bouts.isActive(one) && [one.a, one.b].includes(characterId));
  if (bout) callOne(state, bout, characterId);
  else tell(characterId, Locale.text("evening.goesOn", { title: state.title }));
}

module.exports = { progress, opened, drawn, finished, cancelled, welcomeBack };
