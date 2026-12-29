// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { hand } = require("./config.js");
const { Locale, refuse, plays, inform } = require("./base.js");
const Near = require("./near.js");

const Characters = Core.service("characters");
const Notify = Core.service("notify");

const LAPSED = "lapsed";

const invites = new Map();
const pauses = new Map();

function has(characterId) {
  return invites.has(characterId);
}

function pairOf(fromId, toId) {
  return `${fromId}:${toId}`;
}

function isPaused(pair) {
  const now = Date.now();
  for (const [key, until] of pauses) if (until <= now) pauses.delete(key);
  return pauses.has(pair);
}

function drop(invite) {
  for (const { characterId } of [invite.from, invite.to]) {
    if (invites.get(characterId) === invite) invites.delete(characterId);
  }
}

function withdraw(characterId) {
  const invite = invites.get(characterId);
  if (invite?.from.characterId === characterId) drop(invite);
}

function leave(characterId) {
  const invite = invites.get(characterId);
  if (invite) drop(invite);
}

function askPartner({ from, to }) {
  const question = Notify.ask(to.player, {
    title: Locale.text("hand.askTitle"),
    text: Locale.text("hand.ask", { name: from.name }),
    yes: Locale.text("hand.yes"),
    no: Locale.text("hand.no"),
  });
  const deadline = new Promise((resolve) => setTimeout(() => resolve(LAPSED), hand.answerMs));
  return Promise.race([question, deadline]);
}

function add(from, to) {
  if (invites.has(from.characterId)) refuse("hand.pending");
  if (invites.has(to.characterId)) refuse("hand.partnerBusy", { name: to.name });
  if (isPaused(pairOf(from.characterId, to.characterId))) refuse("hand.paused", { name: to.name });
  const invite = { from, to };
  invites.set(from.characterId, invite);
  invites.set(to.characterId, invite);
  return invite;
}

async function settle(invite) {
  const { from, to } = invite;
  const answer = await askPartner(invite).catch((err) => {
    drop(invite);
    throw err;
  });
  if (invites.get(from.characterId) !== invite) {
    if (answer === true) inform(to.player, Locale.text("hand.withdrawn", { name: from.name }), "warning");
    return false;
  }
  drop(invite);
  if (answer !== true) {
    pauses.set(pairOf(from.characterId, to.characterId), Date.now() + hand.pauseMs);
    refuse(answer === false ? "hand.declined" : "hand.noAnswer", { name: to.name });
  }
  if (!plays(from.player, from.characterId) || !plays(to.player, to.characterId) || !Near.isNear(from.player, to.player)) refuse("hand.tooFar", { name: to.name });
  return true;
}

function partner(player, character, toId) {
  const other = Number.isInteger(toId) && toId !== character.id ? Characters.playerOf(toId) : null;
  const active = other ? Characters.active(other) : null;
  if (!active || !Near.isNear(player, other)) refuse("hand.gone");
  return { player: other, characterId: active.id, name: active.name };
}

module.exports = { has, add, settle, withdraw, leave, partner };
