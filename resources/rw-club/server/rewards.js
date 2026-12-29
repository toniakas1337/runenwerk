// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { RESOURCE, rewards } = require("./config.js");
const { Locale, run } = require("./base.js");

const Characters = Core.service("characters");
const Chronicle = Core.service("chronicle", ["add"]);
const HousePoints = Core.service("housepoints", ["award"]);

const KIND = "duel";

function write(characterId, key, title, mark) {
  if (!Core.has("chronicle")) return;
  run(() => Chronicle.add(characterId, { module: RESOURCE, kind: KIND, key, values: { title }, mark }));
}

function tookPart({ title, entries }) {
  for (const { id } of entries) write(id, "chronicle.firstTournament", title, "firstTournament");
}

function awardHouse({ id, title, leader, winner }) {
  return HousePoints.award(winner, rewards.housePoints, {
    module: RESOURCE,
    actor: Characters.playerOf(leader.id) ?? undefined,
    reason: Locale.text("rewards.reason", { title }),
    reference: `${RESOURCE}:tournament:${id}`,
  });
}

function won(state) {
  if (state.winner === null) return;
  write(state.winner, "chronicle.wonTournament", state.title, `tournament:${state.id}`);
  const isWorth = rewards.housePoints > 0 && state.entries.length >= rewards.minPlayers;
  if (isWorth && Core.has("housepoints")) run(() => awardHouse(state));
}

module.exports = { tookPart, won };
