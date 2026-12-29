// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const { duel } = require("./config.js");

const MARK_MAX = 80;
const MEAL = "meal:";
const OUTCOMES = ["win", "draw", "forfeit"];

function isId(value) {
  return Number.isInteger(value) && value > 0;
}

function one(characterId, mark = null, amount = 1) {
  return [{ characterId, mark, amount }];
}

function readDuel({ a, b, outcome, seconds }) {
  if (a === b || !OUTCOMES.includes(outcome) || (outcome === "forfeit" && !(seconds >= duel.forfeitSeconds))) return [];
  return [...one(a, `duel:${b}`), ...one(b, `duel:${a}`)];
}

function readEvening({ tournamentId, characterIds }) {
  return Array.isArray(characterIds) ? characterIds.flatMap((id) => one(id, `evening:${tournamentId}`)) : [];
}

const DEEDS = {
  lesson: {
    module: "rw-school",
    event: "rw:school:attended",
    isAwaited: true,
    fields: ["subject", "kind"],
    read: ({ characterId, lessonId }) => one(characterId, `lesson:${lessonId}`),
  },
  topic: {
    module: "rw-school",
    event: "rw:school:learned",
    fields: ["subject", "kind", "via"],
    read: ({ characterId, topic, via }) => (via === "staff" ? [] : one(characterId, `topic:${topic}`)),
  },
  potion: {
    module: "rw-alchemy",
    event: "rw:alchemy:brewed",
    fields: ["recipe", "quality"],
    read: ({ characterId }) => one(characterId),
  },
  ingredient: {
    module: "rw-alchemy",
    event: "rw:alchemy:gathered",
    fields: ["ingredient"],
    read: ({ characterId, amount }) => one(characterId, null, amount),
  },
  duel: { module: "rw-duel", event: "rw:duel:ended", fields: [], needsNoPlace: true, read: readDuel },
  evening: { module: "rw-club", event: "rw:club:evening", isAwaited: true, fields: [], read: readEvening },
  letter: {
    module: "rw-post",
    event: "rw:post:read",
    fields: [],
    needsNoPlace: true,
    read: ({ kind, sender, recipient }) => (kind !== "letter" || sender === recipient ? [] : one(sender, `letter:${recipient}`)),
  },
  book: {
    module: "rw-library",
    event: "rw:library:finished",
    fields: ["book"],
    read: ({ characterId, kind, book }) => (kind === "open" ? one(characterId, `book:${book}`) : []),
  },
  homework: {
    module: "rw-homework",
    event: "rw:homework:done",
    fields: ["subject", "book"],
    read: ({ characterId, taskId }) => one(characterId, `homework:${taskId}`),
  },
  meal: {
    module: "rw-needs",
    event: "rw:needs:changed",
    fields: [],
    isDaily: true,
    read: ({ characterId, reason }) => (String(reason).startsWith(MEAL) ? one(characterId, String(reason)) : []),
  },
  pet: {
    module: "rw-pets",
    event: "rw:pets:fed",
    fields: ["kind"],
    isDaily: true,
    read: ({ characterId, petId }) => one(characterId, `pet:${petId}`),
  },
  journey: {
    module: "rw-travel",
    event: "rw:travel:arrived",
    fields: ["kind"],
    isDaily: true,
    read: ({ characterId, to }) => one(characterId, `journey:${to?.id}`),
  },
};

function read(id, data) {
  if (data === null || typeof data !== "object") return [];
  return DEEDS[id]
    .read(data)
    .filter(({ characterId, amount }) => isId(characterId) && Number.isInteger(amount) && amount > 0)
    .map((entry) => ({ ...entry, mark: entry.mark === null ? null : entry.mark.slice(0, MARK_MAX) }));
}

module.exports = { DEEDS, read };
