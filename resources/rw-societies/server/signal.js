// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { sign } = require("./config.js");
const { Locale, send, inform, limitKey } = require("./base.js");
const Near = require("./near.js");
const Signs = require("./signs.js");
const Store = require("./store.js");

const limiter = Core.limiter({ amount: 1, windowMs: sign.pauseMs });

function yawBetween(from, to) {
  return (Math.atan2(to.position.y - from.position.y, to.position.x - from.position.x) * 180) / Math.PI;
}

function give(player, character) {
  if (!limiter.allow(limitKey(player))) return;
  inform(player, Locale.text("signal.given"));
  const mine = Store.of(character.id);
  if (!mine.length) return;
  for (const other of Near.around(player, character.id, sign.distance)) {
    const society = mine.find(({ members }) => members.has(other.character.id));
    if (!society) continue;
    send(other.player, "sign", { playerId: player.id, lines: Signs[society.sign], yaw: yawBetween(other.player, player), showMs: sign.showMs });
    inform(other.player, Locale.text("signal.seen", { name: character.name, society: society.name }));
  }
}

module.exports = { give };
