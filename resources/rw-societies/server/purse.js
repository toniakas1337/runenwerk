// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { RESOURCE, founding } = require("./config.js");
const { Locale, report, refuse } = require("./base.js");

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

async function statusOf(reference) {
  const booking = await Money.transaction(reference);
  if (booking?.status !== PENDING) return booking?.status ?? null;
  return (await Money.discard(reference, "The booking was cut off")).status;
}

async function hasPaidFromAccount(id) {
  return (await statusOf(referenceFor("fee", id))) === COMPLETED;
}

async function balance(player) {
  return founding.takesAccount ? (await Money.account(player)).balance : 0;
}

async function chooseSource(player, fee) {
  if (fee === 0) return FREE;
  if ((await Money.cash(player)) >= fee) return POUCH;
  if ((await balance(player)) >= fee) return ACCOUNT;
  return refuse("found.noMoney", { fee });
}

async function payFromPouch(player, fee) {
  try {
    await Money.take(player, fee);
    return true;
  } catch (err) {
    if (!TOO_LITTLE.includes(err?.code)) report(err);
    return false;
  }
}

async function payFromAccount(player, { id, fee }) {
  const reference = referenceFor("fee", id);
  try {
    const account = await Money.account(player);
    await Money.debit(account.id, fee, { module: RESOURCE, actor: player, memo: Locale.text("found.memo"), reference });
    return true;
  } catch (err) {
    if (TOO_LITTLE.includes(err?.code)) return false;
    report(err);
    return hasPaidFromAccount(id);
  }
}

function pay(player, bill) {
  if (bill.paidFrom === FREE) return true;
  return bill.paidFrom === POUCH ? payFromPouch(player, bill.fee) : payFromAccount(player, bill);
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

async function refund({ id, characterId, fee, paidFrom }) {
  if (paidFrom === FREE) return;
  const reference = await unusedReference(referenceFor("refund", id));
  if (!reference) return;
  const account = await Money.account(characterId);
  await Money.credit(account.id, fee, { module: RESOURCE, memo: Locale.text("found.refundMemo"), reference });
}

module.exports = { ACCOUNT, chooseSource, hasPaidFromAccount, pay, refund };
