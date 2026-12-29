// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { RESOURCE, takesAccount } = require("./config.js");
const { report, refuse, plays } = require("./base.js");

const Money = Core.service("money");

const FREE = "free";
const POUCH = "pouch";
const ACCOUNT = "account";
const COMPLETED = "completed";
const TOO_LITTLE = ["money:insufficient", "money:insufficient-cash", "INSUFFICIENT_COUNT"];

function referenceFor(what, id) {
  return `${RESOURCE}:${what}:${id}`;
}

async function isBooked(reference) {
  return (await Money.transaction(reference))?.status === COMPLETED;
}

async function balance(player) {
  return takesAccount ? (await Money.account(player)).balance : 0;
}

async function chooseSource(player, price) {
  if (price === 0) return FREE;
  if ((await Money.cash(player)) >= price) return POUCH;
  if ((await balance(player)) >= price) return ACCOUNT;
  return refuse(takesAccount ? "journey.noMoney" : "journey.noCash");
}

async function payFromPouch(player, price) {
  try {
    await Money.take(player, price);
    return true;
  } catch (err) {
    if (!TOO_LITTLE.includes(err?.code)) report(err);
    return false;
  }
}

async function payFromAccount(player, { id, price, memo }) {
  const reference = referenceFor("journey", id);
  try {
    const account = await Money.account(player);
    await Money.debit(account.id, price, { module: RESOURCE, actor: player, memo, reference });
    return true;
  } catch (err) {
    if (TOO_LITTLE.includes(err?.code)) return false;
    report(err);
    return isBooked(reference);
  }
}

function pay(player, journey) {
  if (journey.paidFrom === FREE) return true;
  return journey.paidFrom === POUCH ? payFromPouch(player, journey.price) : payFromAccount(player, journey);
}

async function putBack(player, amount) {
  try {
    await Money.give(player, amount);
    return true;
  } catch (err) {
    report(err);
    return false;
  }
}

async function refund(player, { id, characterId, price, paidFrom }, memo) {
  if (paidFrom === FREE) return;
  if (paidFrom === POUCH && plays(player, characterId) && (await putBack(player, price))) return;
  const reference = referenceFor("refund", id);
  if (await isBooked(reference)) return;
  const account = await Money.account(characterId);
  await Money.credit(account.id, price, { module: RESOURCE, memo, reference });
}

function cash(player) {
  return Money.cash(player);
}

module.exports = { cash, balance, chooseSource, pay, refund };
