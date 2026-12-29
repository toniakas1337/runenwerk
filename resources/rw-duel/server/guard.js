// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const GRACE_MS = 15000;

const spared = new Map();

function spare(playerIds) {
  const now = Date.now();
  for (const [playerId, until] of spared) {
    if (until <= now) spared.delete(playerId);
  }
  for (const playerId of playerIds) spared.set(playerId, now + GRACE_MS);
}

function isSpared(playerId) {
  return (spared.get(playerId) ?? 0) > Date.now();
}

function decide(hit, duels, running) {
  const ofVictim = duels.get(hit.victim);
  const ofAttacker = duels.get(hit.attacker);
  if (ofVictim || ofAttacker) return ofVictim === ofAttacker && ofVictim.phase === running;
  if (isSpared(hit.victim) || isSpared(hit.attacker)) return false;
  return undefined;
}

module.exports = { spare, decide };
