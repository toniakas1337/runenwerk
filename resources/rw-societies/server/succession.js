// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { members } = require("./config.js");
const { DAY_MS, report } = require("./base.js");
const Members = require("./members.js");
const { LEADER } = require("./ranks.js");
const Store = require("./store.js");
const { inTurn } = require("./turns.js");

const Characters = Core.service("characters");

function isAway({ seenAt }, days) {
  return days > 0 && Date.now() - seenAt > days * DAY_MS;
}

function heirOf(society) {
  return [...society.members.values()]
    .filter((member) => member.rank !== LEADER && !isAway(member, members.leaderAwayDays))
    .sort((a, b) => b.rank - a.rank || a.joinedAt - b.joinedAt)[0];
}

async function check(society) {
  if (Store.get(society.id) !== society) return;
  const all = [...society.members.values()];
  if (all.every((member) => isAway(member, members.abandonedDays))) {
    await Members.dissolve(society, { kind: "abandoned" });
    return;
  }
  const leader = all.find(({ rank }) => rank === LEADER);
  const heir = leader && isAway(leader, members.leaderAwayDays) ? heirOf(society) : null;
  if (heir) await Members.passOn(society, leader.characterId, heir.characterId, null);
}

async function run() {
  for (const { character } of Characters.sessions()) if (character) await Store.seen(character);
  for (const society of Store.all()) await inTurn(society.id, () => check(society)).catch(report);
}

module.exports = { run };
