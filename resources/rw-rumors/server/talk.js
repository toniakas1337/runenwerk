// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const { RESOURCE, talk } = require("./config.js");
const { Locale, refuse, refuseCount, announce } = require("./base.js");
const Chronicle = require("./chronicle.js");
const Echoes = require("./echoes.js");
const Log = require("./log.js");
const Memory = require("./memory.js");
const People = require("./people.js");
const Place = require("./place.js");
const Suspensions = require("./suspensions.js");
const Texts = require("./texts.js");
const Words = require("./words.js");

const FRESH = 0.34;
const FADING = 0.75;
const FEW = 1;
const SOME = 5;

async function demandVoice(who, player) {
  await Suspensions.demandNone(who.account);
  if (People.isDown(who.id)) refuse("talk.down");
  return Place.demand(player);
}

async function start(who, player, order) {
  const place = await demandVoice(who, player);
  const words = Words.readText(order, "rumor");
  const now = Date.now();
  if ((await Texts.count("author_account = ? AND state = 'talked' AND ends_at > ?", [who.account, now])) >= talk.alive) refuseCount("talk.tooManyAlive", talk.alive);
  if ((await Log.count(who.account, "start")) >= talk.startsPerDay) refuseCount("talk.tooManyToday", talk.startsPerDay);
  const rumor = await Texts.add({ ...words, kind: "rumor", hand: "neat", isSigned: false, author: who, state: "talked", place, endsAt: now + talk.lifeMs });
  await Log.add(who, "start", { textId: rumor.id });
  await Memory.add(who.id, rumor.id, 0);
  Echoes.keep(rumor);
  await Echoes.add(rumor.id, 0, place);
  announce("started", { id: rumor.id });
  Chronicle.note(who.id, "firstRumor");
  return { text: Locale.text("talk.started"), chosen: rumor.id };
}

function demandKnown(who, id) {
  const rumor = Echoes.rumor(id);
  const entry = Memory.of(who.id)?.get(id);
  if (!rumor || !entry || entry.isForgotten) refuse("talk.gone");
  return { rumor, entry };
}

async function tell(who, player, { id }) {
  const place = await demandVoice(who, player);
  const { entry } = demandKnown(who, id);
  if (Echoes.hangsNear(id, place)) refuse("talk.alreadyHere");
  if ((await Log.count(who.account, "tell", { since: 0, textId: id })) >= talk.tellsPerRumor) refuse("talk.toldEnough");
  if ((await Log.count(who.account, "tell")) >= talk.tellsPerDay) refuseCount("talk.tooManyTold", talk.tellsPerDay);
  if (!Echoes.rumor(id)) refuse("talk.gone");
  await Log.add(who, "tell", { textId: id });
  await Echoes.add(id, Words.capLoss(entry.loss + talk.lossPerTelling), place);
  return Locale.text("talk.told");
}

async function forget(who, { id }) {
  demandKnown(who, id);
  await Memory.forget(who.id, id);
  return Locale.text("talk.forgotten");
}

function age({ createdAt, endsAt }) {
  return Math.min(1, (Date.now() - createdAt) / (endsAt - createdAt));
}

function freshness(rumor) {
  const passed = age(rumor);
  if (passed < FRESH) return "fresh";
  return passed < FADING ? "going" : "fading";
}

function spread(count) {
  if (count < FEW) return "nobody";
  if (talk.famousAt && count >= talk.famousAt) return "everybody";
  return count < SOME ? "few" : "some";
}

async function hear(characterId, { textId, loss }) {
  const rumor = Echoes.rumor(textId);
  const heard = Words.capLoss(loss + age(rumor) * talk.lossByAge);
  await Memory.add(characterId, textId, heard);
  const listeners = await Memory.listeners(textId);
  if (talk.famousAt && listeners === talk.famousAt) {
    Chronicle.note(rumor.author.id, "famousRumor");
    announce("famous", { id: textId, listeners });
    console.info(`[${RESOURCE}] Rumour ${textId} has reached ${listeners} characters`);
  }
  return Words.blur(rumor.body, textId, heard);
}

async function known(who) {
  const entries = [...(Memory.of(who.id) ?? new Map())]
    .map(([id, entry]) => ({ ...entry, id, rumor: Echoes.rumor(id) }))
    .filter(({ rumor, isForgotten }) => rumor && !isForgotten)
    .sort((a, b) => b.heardAt - a.heardAt);
  return Promise.all(
    entries.map(async ({ id, loss, heardAt, rumor }) => {
      const isOwn = rumor.author.id === who.id;
      const told = await Log.count(who.account, "tell", { since: 0, textId: id });
      return {
        id,
        text: Words.blur(rumor.body, id, loss),
        heardAt,
        isOwn,
        freshness: freshness(rumor),
        spread: isOwn ? spread(await Memory.listeners(id)) : "",
        tellsLeft: Math.max(0, talk.tellsPerRumor - told),
      };
    }),
  );
}

module.exports = { start, tell, forget, hear, known };
