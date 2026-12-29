// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const { owlTime } = require("./config.js");
const { report, isConnected } = require("./util.js");

const landed = new Map();

function leave(playerId) {
  const visit = landed.get(playerId);
  if (!visit) return;
  clearTimeout(visit.timer);
  landed.delete(playerId);
  try {
    if (isConnected(visit.player) && visit.player.getPerch()?.species === visit.species) visit.player.setPerch(null);
  } catch (err) {
    report(err);
  }
}

function land(player, perch) {
  if (!perch || !isConnected(player)) return;
  try {
    if (landed.has(player.id)) leave(player.id);
    if (player.getPerch()) return;
    player.setPerch(perch);
    landed.set(player.id, { player, species: perch.species, timer: setTimeout(() => leave(player.id), owlTime) });
  } catch (err) {
    report(err);
  }
}

function clear() {
  for (const playerId of [...landed.keys()]) leave(playerId);
}

module.exports = { land, leave, clear };
