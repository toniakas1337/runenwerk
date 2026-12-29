// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const HmpInventory = Imports.get("hmp-inventory");
const Banking = Imports.get("hmp-banking");
const Shapes = require("./shapes");

const GALLEONS = "native:galleons";

function shapeAccount(source) {
  return {
    id: source.id,
    number: source.number,
    balance: source.balance,
    characterId: source.characterId,
    name: source.label,
    currency: source.currency,
    active: source.status === "active",
  };
}

function contextFor({ module, actor, memo, reference }) {
  return { resource: module, actor, memo, reference };
}

function cash(player) {
  return HmpInventory.inventory.count(player, GALLEONS);
}

function give(player, amount) {
  return HmpInventory.inventory.add(player, GALLEONS, amount);
}

function take(player, amount) {
  return HmpInventory.inventory.remove(player, GALLEONS, amount);
}

async function account(target) {
  return shapeAccount(await Banking.accounts.personal(target));
}

async function accountByNumber(number) {
  try {
    const found = await Banking.accounts.byNumber(number);
    return found ? shapeAccount(found) : null;
  } catch (err) {
    if (err?.name === "TypeError") return null;
    throw err;
  }
}

function canAccess(player, accountId, action) {
  return Banking.accounts.can(player, accountId, action);
}

async function deposit(player, accountId, amount) {
  return Shapes.transaction(await Banking.cash.deposit(player, accountId, amount));
}

async function withdraw(player, accountId, amount) {
  return Shapes.transaction(await Banking.cash.withdraw(player, accountId, amount));
}

async function transfer(fromAccountId, toAccountId, amount, context) {
  return Shapes.transaction(await Banking.transactions.transfer(fromAccountId, toAccountId, amount, contextFor(context)));
}

async function credit(accountId, amount, context) {
  return Shapes.transaction(await Banking.transactions.credit(accountId, amount, contextFor(context)));
}

async function debit(accountId, amount, context) {
  return Shapes.transaction(await Banking.transactions.debit(accountId, amount, contextFor(context)));
}

async function transaction(reference) {
  const found = await Banking.transactions.get(reference);
  return found ? Shapes.transaction(found) : null;
}

async function discard(reference, reason) {
  return Shapes.transaction(await Banking.transactions.reconcile(reference, "fail", reason));
}

async function history(accountId, limit) {
  return (await Banking.transactions.history(accountId, limit)).map(Shapes.transaction);
}

module.exports = { cash, give, take, account, accountByNumber, canAccess, deposit, withdraw, transfer, credit, debit, transaction, discard, history };
