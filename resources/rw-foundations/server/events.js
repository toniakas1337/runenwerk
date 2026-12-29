// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Shapes = require("./shapes");

function shapeCharacter({ session, character }) {
  return { player: session.player, character: Shapes.character(character) };
}

function shapeGroup({ ownerId, group, scope, key }) {
  return {
    scope: (group?.scope ?? scope) === "account" ? "account" : "character",
    id: ownerId,
    group: group?.key ?? key,
    grade: group?.grade ?? null,
  };
}

function shapeHouse({ player, character, membership, previousHouse }) {
  return {
    player,
    characterId: membership?.characterId ?? character?.id ?? null,
    house: membership?.house ?? null,
    previous: previousHouse,
  };
}

function shapePosition({ employment }) {
  return {
    characterId: employment.characterId,
    job: employment.jobId,
    grade: employment.status === "employed" ? employment.grade : null,
  };
}

function shapePay({ employment, transaction }) {
  return { characterId: employment.characterId, job: employment.jobId, amount: transaction.amount };
}

function shapeTransaction({ transaction }) {
  return { transaction: Shapes.transaction(transaction) };
}

const FORWARDS = [
  ["characters", "hmp:session:ready", "rw:session:ready", Shapes.session],
  ["characters", "hmp:session:ended", "rw:session:gone", Shapes.session],
  ["characters", "hmp:spawn:complete", "rw:character:ready", shapeCharacter],
  ["characters", "hmp:character:unloaded", "rw:character:gone", shapeCharacter],
  ["groups", "hmp:groups:changed", "rw:groups:changed", shapeGroup],
  ["house", "hmp:houses:changed", "rw:house:changed", shapeHouse],
  ["jobs", "hmp:jobs:hired", "rw:jobs:changed", shapePosition],
  ["jobs", "hmp:jobs:grade", "rw:jobs:changed", shapePosition],
  ["jobs", "hmp:jobs:fired", "rw:jobs:changed", shapePosition],
  ["jobs", "hmp:jobs:paid", "rw:jobs:paid", shapePay],
  ["money", "hmp:banking:transaction", "rw:money:account", shapeTransaction],
  ["money", "hmp:banking:deposited", "rw:money:account", shapeTransaction],
  ["money", "hmp:banking:withdrawn", "rw:money:account", shapeTransaction],
];

function forward(services) {
  for (const [service, from, to, shape] of FORWARDS) {
    if (services.includes(service)) Events.on(from, (data) => Events.emit(to, shape(data)));
  }
}

module.exports = { forward };
