// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { RESOURCE, rent } = require("./config.js");
const { report } = require("./base.js");

const Money = Core.service("money");

const FREE = "free";
const POUCH = "pouch";
const ACCOUNT = "account";
const COMPLETED = "completed";
const PENDING = "pending";
const TOO_LITTLE = ["money:insufficient", "money:insufficient-cash", "INSUFFICIENT_COUNT"];

function referenceFor(what, id) {
  return `${RESOURCE}:${what}:${id}`;
}

async function balance(characterId) {
  return (await Money.account(characterId)).balance;
}

function cash(player) {
  return player ? Money.cash(player) : 0;
}

async function chooseSource(characterId, player, amount) {
  if (amount === 0) return FREE;
  if ((await balance(characterId)) >= amount) return ACCOUNT;
  if (rent.takesPouch && player && (await cash(player)) >= amount) return POUCH;
  return null;
}

async function payFromPouch(player, amount) {
  try {
    await Money.take(player, amount);
    return true;
  } catch (err) {
    if (!TOO_LITTLE.includes(err?.code)) report(err);
    return false;
  }
}

async function statusOf(reference) {
  const booking = await Money.transaction(reference);
  if (booking?.status !== PENDING) return booking?.status ?? null;
  return (await Money.discard(reference, "The booking was cut off")).status;
}

async function isBooked(id) {
  return (await statusOf(referenceFor("rent", id))) === COMPLETED;
}

async function payFromAccount({ id, characterId, amount, memo }) {
  try {
    const account = await Money.account(characterId);
    await Money.debit(account.id, amount, { module: RESOURCE, memo, reference: referenceFor("rent", id) });
    return true;
  } catch (err) {
    if (TOO_LITTLE.includes(err?.code)) return false;
    report(err);
    return isBooked(id);
  }
}

function pay(player, payment) {
  if (payment.paidFrom === FREE) return true;
  return payment.paidFrom === POUCH ? payFromPouch(player, payment.amount) : payFromAccount(payment);
}

async function unusedReference(base) {
  let reference = base;
  for (let attempt = 2; ; attempt += 1) {
    const status = await statusOf(reference);
    if (status === null) return reference;
    if (status === COMPLETED) return null;
    reference = `${base}:${attempt}`;
  }
}

async function refund(characterId, tenancyId, amount, memo) {
  const reference = await unusedReference(referenceFor("refund", tenancyId));
  if (!reference) return;
  const account = await Money.account(characterId);
  await Money.credit(account.id, amount, { module: RESOURCE, memo, reference });
}

module.exports = { ACCOUNT, balance, cash, chooseSource, isBooked, pay, refund };
