// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { RESOURCE, gift } = require("./config.js");
const { Locale, Refusal, report, refuse, plays, inform, announce } = require("./base.js");
const { inTurn } = require("./turns.js");
const Company = require("./company.js");
const Errands = require("./errands.js");
const Kinds = require("./kinds.js");
const Near = require("./near.js");
const Pets = require("./pets.js");
const { OWNERSHIP, writeChronicle } = require("./trade.js");

const Characters = Core.service("characters");
const Notify = Core.service("notify");

const open = new Set();
const pauses = new Map();
let onDone = () => {};

function pairOf(from, to) {
  return `${from.character.id}:${to.character.id}`;
}

function isPaused(pair) {
  const now = Date.now();
  for (const [key, until] of pauses) if (until <= now) pauses.delete(key);
  return pauses.has(pair);
}

function ask(from, to, pet) {
  const question = Notify.ask(to.player, {
    title: Locale.text("gift.askTitle"),
    text: Locale.text("gift.ask", { owner: from.character.name, name: pet.name, animal: Kinds.get(pet.kind).phrase }),
    yes: Locale.text("gift.yes"),
    no: Locale.text("gift.no"),
  });
  const deadline = new Promise((resolve) => setTimeout(() => resolve(null), gift.answerMs));
  return Promise.race([question, deadline]);
}

function handOver(from, to, petId) {
  return inTurn(OWNERSHIP, async () => {
    const pet = Pets.of(from.character.id);
    const values = { owner: from.character.name, taker: to.character.name, name: pet?.name };
    const bothThere = plays(from.player, from.character.id) && plays(to.player, to.character.id);
    if (!bothThere || pet?.id !== petId || !Near.isNear(from.player, to.player)) refuse("gift.lapsed");
    if (Pets.of(to.character.id)) refuse("gift.hasOne", values);
    if (Errands.isAway(from.character.id)) refuse("away", values);
    if (!(await Pets.pass(pet, to.character.id))) refuse("gift.lapsed");
    Company.hide(from.character.id);
    Company.refresh(to.character.id);
    console.info(`[${RESOURCE}] Character ${from.character.id} gave pet ${pet.id}, ${pet.kind} "${pet.name}", to character ${to.character.id}`);
    writeChronicle(to.character.id, pet);
    announce("left", { characterId: from.character.id, petId, kind: pet.kind, via: "gift" });
    announce("adopted", { characterId: to.character.id, petId, kind: pet.kind, via: "gift" });
    inform(from.player, Locale.text("gift.given", values), "success");
    inform(to.player, Locale.text("gift.received", values), "success");
  });
}

async function settle(from, to, pet) {
  const answer = await ask(from, to, pet);
  if (answer === true) return handOver(from, to, pet.id);
  pauses.set(pairOf(from, to), Date.now() + gift.pauseMs);
  return refuse(answer === false ? "gift.declined" : "gift.noAnswer", { taker: to.character.name, name: pet.name });
}

function explain(err, people) {
  if (!(err instanceof Refusal)) report(err);
  const text = err instanceof Refusal ? err.message : Locale.text("failed");
  for (const player of people) inform(player, text, "warning");
}

function offer(player, character, { to: toId }) {
  const pet = Pets.of(character.id) ?? refuse("noPet");
  if (Errands.isAway(character.id)) refuse("away", { name: pet.name });
  const other = Number.isInteger(toId) && toId !== character.id ? Characters.playerOf(toId) : null;
  const taker = other ? Characters.active(other) : null;
  if (!taker || !Near.isNear(player, other)) refuse("gift.gone");
  const from = { player, character };
  const to = { player: other, character: taker };
  if (!Pets.isLoaded(taker.id)) refuse("notReady");
  if (Pets.of(taker.id)) refuse("gift.hasOne", { taker: taker.name });
  if (open.has(character.id) || open.has(taker.id)) refuse("gift.pending");
  if (isPaused(pairOf(from, to))) refuse("gift.paused", { taker: taker.name });
  open.add(character.id).add(taker.id);
  settle(from, to, pet)
    .catch((err) => explain(err, err instanceof Refusal && err.message === Locale.text("gift.lapsed") ? [player, other] : [player]))
    .finally(() => {
      open.delete(character.id);
      open.delete(taker.id);
      onDone([player, other]);
    });
  return Locale.text("gift.asked", { taker: taker.name });
}

module.exports = { offer, setUp: (done) => (onDone = done) };
