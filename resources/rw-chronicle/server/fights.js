// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { inOrder } = require("./queue.js");
const Entries = require("./entries.js");
const Tally = require("./tally.js");

const Characters = Core.service("characters");

const FOUGHT = ["win", "forfeit", "draw"];
const WARD = "hospital-wing";

async function nameOf(characterId) {
  const [found] = await Characters.names([characterId]);
  return found?.name ?? "";
}

function duelKey(result, duels, wins) {
  if (duels === 1) return `entries.duel.first.${result}`;
  if (result !== "won") return "";
  return wins === 1 ? "entries.duel.firstWin" : "entries.duel.won";
}

function noteDuel(characterId, opponentId, winner) {
  const decided = winner === characterId ? "won" : "lost";
  const result = winner ? decided : "draw";
  inOrder(characterId, async () => {
    const duels = await Tally.raise(characterId, "duels");
    const wins = result === "won" ? await Tally.raise(characterId, "duelsWon") : 0;
    const key = duelKey(result, duels, wins);
    if (!key) return;
    const values = { opponent: await nameOf(opponentId), opponentId };
    await Entries.add(characterId, { kind: "duel", key, values, routine: key === "entries.duel.won" });
  });
}

function duelEnded({ a, b, outcome, winner }) {
  if (!FOUGHT.includes(outcome)) return;
  noteDuel(a, b, winner);
  noteDuel(b, a, winner);
}

function downed({ victim, attacker }) {
  inOrder(victim, async () => {
    const draft = attacker
      ? { key: "entries.combat.downedBy", values: { attacker: await nameOf(attacker), attackerId: attacker } }
      : { key: "entries.combat.downed" };
    await Entries.add(victim, { kind: "combat", mark: "downed", ...draft });
  });
  if (!attacker) return;
  inOrder(attacker, async () => {
    const values = { victim: await nameOf(victim), victimId: victim };
    await Entries.add(attacker, { kind: "combat", key: "entries.combat.won", values, mark: "combatWon" });
  });
}

function helped(characterId, helper) {
  inOrder(characterId, async () => {
    const draft = helper
      ? { key: "entries.help.receivedFrom", values: { helper: await nameOf(helper), helperId: helper } }
      : { key: "entries.help.received" };
    await Entries.add(characterId, { kind: "help", mark: "helpReceived", ...draft });
  });
  if (!helper) return;
  inOrder(helper, async () => {
    const values = { patient: await nameOf(characterId), patientId: characterId };
    await Entries.add(helper, { kind: "help", key: "entries.help.given", values, mark: "helpGiven" });
  });
}

function revived({ characterId, via, helper }) {
  if (via === "helped") helped(characterId, helper);
  if (via !== WARD) return;
  inOrder(characterId, () => Entries.add(characterId, { kind: "help", key: "entries.help.ward", mark: "ward" }));
}

module.exports = { duelEnded, downed, revived };
