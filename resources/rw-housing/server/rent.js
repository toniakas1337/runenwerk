// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { RESOURCE, rent: settings } = require("./config.js");
const { Locale } = require("./base.js");
const Purse = require("./purse.js");
const Tenancies = require("./tenancies.js");

const Characters = Core.service("characters");
const Db = Core.service("db");

const OPEN = "open";
const PAID = "paid";

function forget(id) {
  return Db.query("DELETE FROM rw_housing_rent WHERE id = ? AND status = ?", [id, OPEN]);
}

async function count(tenancy, { id, week }) {
  await Db.query("UPDATE rw_housing_tenancy SET weeks = ?, paid_until = paid_until + ?, arrears_since = NULL WHERE id = ? AND weeks = ?", [week, settings.weekMs, tenancy.id, week - 1]);
  await Db.query("UPDATE rw_housing_rent SET status = ? WHERE id = ?", [PAID, id]);
  const latest = Tenancies.current(tenancy) ?? tenancy;
  if (latest.weeks >= week) return latest;
  return Tenancies.put({ ...latest, weeks: week, paidUntil: latest.paidUntil + settings.weekMs, arrearsSince: null });
}

async function settle(tenancy) {
  const [row] = await Db.query("SELECT id, week, amount, paid_from FROM rw_housing_rent WHERE tenancy_id = ? AND status = ?", [tenancy.id, OPEN]);
  if (!row) return tenancy;
  const payment = { id: Number(row.id), week: Number(row.week) };
  const isTaken = payment.week <= tenancy.weeks || String(row.paid_from) !== Purse.ACCOUNT || (await Purse.isBooked(payment.id));
  if (!isTaken) {
    await forget(payment.id);
    return tenancy;
  }
  console.warn(`[${RESOURCE}] Week ${payment.week} of tenancy ${tenancy.id} was cut off while ${row.amount} galleons were being paid from ${row.paid_from}, it counts as paid`);
  return count(tenancy, payment);
}

async function payWeek(before) {
  const tenancy = await settle(before);
  if (tenancy.weeks > before.weeks) return tenancy;
  const player = Characters.playerOf(tenancy.characterId);
  const paidFrom = await Purse.chooseSource(tenancy.characterId, player, tenancy.rent);
  if (!paidFrom) return null;
  const week = tenancy.weeks + 1;
  const row = await Db.query("INSERT INTO rw_housing_rent (tenancy_id, week, amount, paid_from, status, created_at) VALUES (?, ?, ?, ?, ?, ?)", [
    tenancy.id, week, tenancy.rent, paidFrom, OPEN, Date.now(),
  ]);
  const payment = {
    id: Number(row.insertId),
    week,
    characterId: tenancy.characterId,
    amount: tenancy.rent,
    paidFrom,
    memo: Locale.text("rent.memo", { title: tenancy.title }),
  };
  if (!(await Purse.pay(player, payment))) {
    await forget(payment.id);
    return null;
  }
  return count(tenancy, payment);
}

module.exports = { settle, payWeek };
