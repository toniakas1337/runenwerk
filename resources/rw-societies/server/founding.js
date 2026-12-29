// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const { founding } = require("./config.js");
const { Locale, refuse, refuseCount, plays, inform, tell } = require("./base.js");
const Asking = require("./asking.js");
const Diary = require("./diary.js");
const Ledger = require("./ledger.js");
const Log = require("./log.js");
const Near = require("./near.js");
const Signs = require("./signs.js");
const Store = require("./store.js");
const Words = require("./words.js");

const plans = new Map();

let onFounded = () => {};

function setUp(founded) {
  onFounded = founded;
}

function isFull(characterId) {
  return Store.memberships(characterId) >= founding.perCharacter;
}

function planOf(characterId) {
  return plans.get(characterId) ?? null;
}

function chooseFounders(player, character, ids) {
  const wanted = Array.isArray(ids) ? [...new Set(ids)] : [];
  const needed = founding.founders - 1;
  if (wanted.length !== needed) refuseCount("found.choose", needed);
  return wanted.map((id) => {
    const person = Near.find(player, character.id, founding.distance, id) ?? refuse("people.gone");
    if (Asking.isAsked(id)) refuse("people.busy", { name: person.name });
    if (Asking.isPaused(character.id, id)) refuse("people.paused", { name: person.name });
    return person;
  });
}

async function askFounder(character, plan, person) {
  const answer = await Asking.ask(
    person,
    {
      title: Locale.text("title"),
      text: Locale.text("found.ask", { name: character.name, society: plan.name }),
      yes: Locale.text("yes"),
      no: Locale.text("no"),
    },
    founding.answerMs,
  );
  if (!answer) Asking.pause(character.id, person.characterId);
  if (answer && isFull(person.characterId)) {
    inform(person.player, Locale.text("limitReached"), "warning");
    return false;
  }
  return answer;
}

function checkFounders(player, character, plan) {
  if (!plays(player, character.id) || isFull(character.id)) refuse("found.failed");
  for (const person of plan.founders) {
    if (!plays(person.player, person.characterId) || !Near.isNear(player, person.player, founding.distance)) refuse("found.scattered");
    if (isFull(person.characterId)) refuse("found.declined");
  }
}

function celebrate(society) {
  const text = Locale.text("found.done", { society: society.name });
  for (const characterId of society.members.keys()) {
    tell(characterId, text, "success");
    Diary.write(characterId, "founded", society.name);
  }
}

async function carryOut(player, character, plan) {
  const answers = await Promise.all(plan.founders.map((person) => askFounder(character, plan, person)));
  if (answers.includes(false)) refuse("found.declined");
  checkFounders(player, character, plan);
  const society = await Ledger.found(player, character.id, plan);
  await Log.add({ societyId: society.id, kind: "founded", actorId: character.id, detail: society.name });
  celebrate(society);
}

async function settle(player, character, plan) {
  try {
    await carryOut(player, character, plan);
    onFounded(plan.founders.map((person) => person.player));
  } catch (err) {
    for (const { characterId } of plan.founders) tell(characterId, Locale.text("found.nothing"), "warning");
    throw err;
  } finally {
    plans.delete(character.id);
  }
}

function start(player, character, order) {
  if (plans.has(character.id)) refuse("found.pending");
  if (isFull(character.id)) refuse("limitReached");
  const name = Words.readName(order.name);
  if (typeof order.sign !== "string" || !Object.hasOwn(Signs, order.sign)) refuse("found.noSign");
  const plan = { name, sign: order.sign, founders: chooseFounders(player, character, order.founders) };
  plans.set(character.id, plan);
  return { text: plan.founders.length ? Locale.text("found.asked") : "", run: () => settle(player, character, plan) };
}

module.exports = { setUp, isFull, planOf, start };
