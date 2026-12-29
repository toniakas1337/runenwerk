// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const { RESOURCE } = require("./config.js");
const { plays } = require("./base.js");
const Due = require("./due.js");
const Items = require("./items.js");
const Purse = require("./purse.js");

async function takeFrom({ player, characterId }, { item, amount }) {
  if (!plays(player, characterId)) return false;
  return item === Purse.COINS ? Purse.take(player, amount) : Items.take(player, item, amount);
}

async function giveTo({ player, characterId }, { item, amount }) {
  if (!plays(player, characterId)) return false;
  return item === Purse.COINS ? Purse.give(player, amount) : Items.give(player, item, amount);
}

async function giveBack(piece) {
  if (await giveTo(piece.from, piece)) return;
  await Due.keep(piece.from.characterId, piece.item, piece.amount);
}

function canUndo(piece, given) {
  return [piece, ...given].every(({ to }) => plays(to.player, to.characterId));
}

async function undo(held, given) {
  const recovered = [];
  for (const piece of given) {
    if (await takeFrom(piece.to, piece)) recovered.push(piece);
    else console.warn(`[${RESOURCE}] Character ${piece.to.characterId} keeps ${piece.amount} x ${piece.item} of ${piece.from.characterId}, it could not be taken back`);
  }
  for (const piece of [...held, ...recovered]) await giveBack(piece);
}

async function run(pieces) {
  const held = [];
  const given = [];
  for (const piece of pieces) {
    if (!(await takeFrom(piece.from, piece))) {
      await undo(held, given);
      return { isDone: false, reason: "missing", piece };
    }
    held.push(piece);
  }
  while (held.length) {
    const [piece] = held;
    if (!(await giveTo(piece.to, piece))) {
      if (canUndo(piece, given)) {
        await undo(held, given);
        return { isDone: false, reason: "noRoom", piece };
      }
      await Due.keep(piece.to.characterId, piece.item, piece.amount);
    }
    given.push(held.shift());
  }
  return { isDone: true };
}

module.exports = { run };
