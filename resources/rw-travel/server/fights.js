// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const { fightPauseMs, SECOND_MS } = require("./config.js");
const { safe } = require("./base.js");

const lastHits = new Map();

function note(playerId) {
  if (playerId !== null && playerId !== undefined) lastHits.set(Number(playerId), Date.now());
}

function forget(playerId) {
  lastHits.delete(Number(playerId));
}

function secondsLeft(playerId) {
  const since = Date.now() - (lastHits.get(Number(playerId)) ?? -Infinity);
  return Math.max(0, Math.ceil((fightPauseMs - since) / SECOND_MS));
}

function setUp() {
  Events.on(
    "pvpHit",
    safe((casterId, victimId, spell, damage) => {
      if (!(damage > 0)) return;
      note(casterId);
      note(victimId);
    }),
  );
  Events.on(
    "playerDamaged",
    safe((player, amount) => {
      if (amount > 0) note(player?.id);
    }),
  );
  Events.on(
    "npcDamaged",
    safe((npcId, attackerId, amount) => {
      if (amount > 0) note(attackerId);
    }),
  );
}

module.exports = { setUp, forget, secondsLeft };
