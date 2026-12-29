// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { RESOURCE, reputation } = require("./config.js");
const { Locale, run, inTurn, inform, announce } = require("./base.js");
const Records = require("./records.js");

const Characters = Core.service("characters");
const Chronicle = Core.service("chronicle", ["add"]);

const KIND = "prank";

function rankOf(amount) {
  return reputation.ranks.filter((step) => amount >= step).length;
}

function rankName(number) {
  return Locale.text(`page.ranks.r${number}`);
}

function describe(amount) {
  const number = rankOf(amount);
  return { number, fame: amount, from: reputation.ranks[number - 1], next: reputation.ranks[number] ?? null };
}

function worth(good, victims) {
  return good.fame + Math.min(reputation.extraMax, (victims - 1) * reputation.perExtraVictim);
}

function remember(characterId, key, values, mark) {
  if (Core.has("chronicle")) run(() => Chronicle.add(characterId, { module: RESOURCE, kind: KIND, key, values, mark }));
}

function tell(characterId, gain, before, after) {
  const player = Characters.playerOf(characterId);
  if (!player) return;
  const rank = rankOf(after);
  if (rank > rankOf(before)) inform(player, Locale.text("escaped.newRank", { rank: rankName(rank) }), "success");
  else if (gain) inform(player, Locale.plural("escaped.gain", gain), "success");
  else inform(player, Locale.text("escaped.enough"), "success");
}

function escape({ characterId, id, good, victims }) {
  return inTurn(`fame:${characterId}`, async () => {
    const [today, before] = await Promise.all([Records.today(characterId), Records.summary(characterId)]);
    const gain = Math.max(0, Math.min(worth(good, victims), reputation.perDay - today.fame));
    await Records.settle(id, "escaped", gain);
    tell(characterId, gain, before.fame, before.fame + gain);
    remember(characterId, "chronicle.firstPrank", { prank: good.name }, "firstPrank");
    announce("rw:pranks:escaped", { characterId, prankId: id, good: good.id, victims, reputation: before.fame + gain });
  });
}

module.exports = { describe, escape, remember };
