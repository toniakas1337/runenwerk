// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const { room } = require("./config.js");
const { safe } = require("./base.js");

const SECOND_MS = 1000;

const lastHits = new Map();

function note(playerId) {
  if (playerId !== null && playerId !== undefined) lastHits.set(Number(playerId), Date.now());
}

function forget(playerId) {
  lastHits.delete(Number(playerId));
}

function secondsLeft(playerId) {
  const since = Date.now() - (lastHits.get(Number(playerId)) ?? -Infinity);
  return Math.max(0, Math.ceil((room.fightPauseMs - since) / SECOND_MS));
}

function onPvpHit(casterId, victimId, spell, damage) {
  if (!(damage > 0)) return;
  note(casterId);
  note(victimId);
}

function setUp() {
  Events.on("pvpHit", safe(onPvpHit));
  Events.on("playerDamaged", safe((player, amount) => (amount > 0 ? note(player?.id) : undefined)));
  Events.on("npcDamaged", safe((npcId, attackerId, amount) => (amount > 0 ? note(attackerId) : undefined)));
}

module.exports = { setUp, forget, secondsLeft };
