// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { RESOURCE } = require("./config.js");
const { report } = require("./base.js");

const Money = Core.service("money");

const COINS = "galleons";
const COMPLETED = "completed";
const TOO_LITTLE = ["money:insufficient", "money:insufficient-cash", "INSUFFICIENT_COUNT"];

function cash(player) {
  return Money.cash(player);
}

async function balance(player) {
  return (await Money.account(player)).balance;
}

async function take(player, amount) {
  try {
    await Money.take(player, amount);
    return true;
  } catch (err) {
    if (!TOO_LITTLE.includes(err?.code)) report(err);
    return false;
  }
}

async function give(player, amount) {
  try {
    await Money.give(player, amount);
    return true;
  } catch (err) {
    report(err);
    return false;
  }
}

function referenceFor(what, id) {
  return `${RESOURCE}:${what}:${id}`;
}

async function isBooked(reference) {
  return (await Money.transaction(reference))?.status === COMPLETED;
}

async function credit(characterId, amount, { what, id, memo }) {
  const reference = referenceFor(what, id);
  if (await isBooked(reference)) return;
  const account = await Money.account(characterId);
  await Money.credit(account.id, amount, { module: RESOURCE, memo, reference });
}

async function debit(player, amount, { what, id, memo }) {
  const reference = referenceFor(what, id);
  try {
    const account = await Money.account(player);
    await Money.debit(account.id, amount, { module: RESOURCE, actor: player, memo, reference });
    return true;
  } catch (err) {
    if (TOO_LITTLE.includes(err?.code)) return false;
    report(err);
    return isBooked(reference);
  }
}

module.exports = { COINS, cash, balance, take, give, credit, debit };
