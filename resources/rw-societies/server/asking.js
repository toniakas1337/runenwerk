// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { members } = require("./config.js");

const Notify = Core.service("notify");

const LAPSED = "lapsed";

const asked = new Set();
const pauses = new Map();

function pairOf(fromId, toId) {
  return `${fromId}:${toId}`;
}

function pause(fromId, toId) {
  pauses.set(pairOf(fromId, toId), Date.now() + members.pauseMs);
}

function isPaused(fromId, toId) {
  const now = Date.now();
  for (const [key, until] of pauses) if (until <= now) pauses.delete(key);
  return pauses.has(pairOf(fromId, toId));
}

function isAsked(characterId) {
  return asked.has(characterId);
}

async function ask({ player, characterId }, question, answerMs) {
  if (asked.has(characterId)) return false;
  asked.add(characterId);
  let timer = null;
  const deadline = new Promise((resolve) => {
    timer = setTimeout(() => resolve(LAPSED), answerMs);
  });
  try {
    return (await Promise.race([Notify.ask(player, question), deadline])) === true;
  } finally {
    clearTimeout(timer);
    asked.delete(characterId);
  }
}

module.exports = { ask, pause, isPaused, isAsked };
