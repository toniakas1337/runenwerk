// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const { Locale, refuse } = require("./base.js");
const { inLine } = require("./queue.js");
const Crowd = require("./crowd.js");
const Tournament = require("./tournament.js");

async function demandLead({ player }) {
  if (!(await Crowd.canLead(player))) refuse("evening.forbidden");
}

function season(who, data) {
  return { seasonId: Number.isInteger(data.id) ? data.id : null };
}

async function sign(who) {
  await inLine(() => Tournament.sign(who));
  return { text: Locale.text("evening.signed") };
}

async function withdraw(who) {
  await inLine(() => Tournament.withdraw(who));
  return { text: Locale.text("evening.withdrawn") };
}

async function openEvening(who, data) {
  await demandLead(who);
  await inLine(() => Tournament.open(who, data));
  return { text: Locale.text("evening.isOpen") };
}

async function start(who) {
  await demandLead(who);
  await inLine(() => Tournament.start());
  return {};
}

async function cancel(who) {
  await demandLead(who);
  await inLine(() => Tournament.cancel());
  return {};
}

async function decide(who, data) {
  await demandLead(who);
  const winner = data.winner === null ? null : Number(data.winner);
  await inLine(() => Tournament.decide(who, { ...data, winner }));
  return {};
}

module.exports = { ACTIONS: new Map(Object.entries({ season, sign, withdraw, open: openEvening, start, cancel, decide })) };
