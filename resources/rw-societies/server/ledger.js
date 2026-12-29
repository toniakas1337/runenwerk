// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { RESOURCE, room, founding } = require("./config.js");
const { Locale, report, refuse, tell } = require("./base.js");
const Purse = require("./purse.js");
const { ELDER, LEADER } = require("./ranks.js");
const Store = require("./store.js");

const Db = Core.service("db");

const OPEN = "open";
const PAID = "paid";
const UNDONE = "undone";
const BROKEN = "broken";
const REFUND_RETRY_MS = 60000;
const REFUND_TRIES = 60;

function mark(id, status) {
  return Db.query("UPDATE rw_societies_society SET status = ? WHERE id = ?", [status, id]);
}

async function giveBack(bill) {
  await mark(bill.id, PAID);
  await Purse.refund(bill);
  await mark(bill.id, UNDONE);
  if (bill.fee > 0) tell(bill.characterId, Locale.text("found.refunded"));
}

function giveBackLater(bill, tries = REFUND_TRIES) {
  if (tries === 0) return;
  setTimeout(() => {
    giveBack(bill).catch((err) => {
      report(err);
      giveBackLater(bill, tries - 1);
    });
  }, REFUND_RETRY_MS);
}

async function charge(player, characterId, { name, sign }) {
  const { fee } = founding;
  const paidFrom = await Purse.chooseSource(player, fee);
  const row = await Db.query("INSERT INTO rw_societies_society (name, sign, room_key, founder_id, fee, paid_from, status, lighting, founded_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)", [
    name,
    sign,
    Store.newRoomKey(),
    characterId,
    fee,
    paidFrom,
    OPEN,
    room.lighting,
    Date.now(),
  ]);
  const bill = { id: Number(row.insertId), characterId, fee, paidFrom };
  if (!(await Purse.pay(player, bill))) {
    await mark(bill.id, UNDONE);
    refuse("found.noMoney", { fee });
  }
  return bill;
}

async function found(player, characterId, plan) {
  const bill = await charge(player, characterId, plan);
  try {
    await mark(bill.id, PAID);
    await Store.addMember(bill.id, characterId, LEADER);
    for (const founder of plan.founders) await Store.addMember(bill.id, founder.characterId, ELDER);
    return await Store.open(bill.id);
  } catch (err) {
    await giveBack(bill).catch((failure) => {
      report(failure);
      giveBackLater(bill);
    });
    throw err;
  }
}

async function billsWith(status) {
  const rows = await Db.query("SELECT id, founder_id, fee, paid_from FROM rw_societies_society WHERE status = ?", [status]);
  return rows.map((row) => ({ id: Number(row.id), characterId: Number(row.founder_id), fee: Number(row.fee), paidFrom: String(row.paid_from) }));
}

async function settleOpen(bill) {
  if (bill.paidFrom === Purse.ACCOUNT) {
    if (await Purse.hasPaidFromAccount(bill.id)) await giveBack(bill);
    else await mark(bill.id, UNDONE);
    return;
  }
  console.warn(`[${RESOURCE}] Society ${bill.id} of character ${bill.characterId} was cut off while ${bill.fee} galleons were being paid, please check`);
  await mark(bill.id, BROKEN);
}

async function resume() {
  const paid = await billsWith(PAID);
  for (const bill of await billsWith(OPEN)) await settleOpen(bill).catch(report);
  for (const bill of paid) await giveBack(bill).catch(report);
}

module.exports = { found, resume };
