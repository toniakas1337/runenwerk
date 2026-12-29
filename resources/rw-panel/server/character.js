// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { Refusal, readText, readInteger, demand } = require("./validate.js");
const { limits } = require("./config.js");
const Log = require("./log.js");
const Players = require("./players.js");

const Characters = Core.service("characters");
const Downed = Core.service("downed", ["is", "revive"]);
const Groups = Core.service("groups");
const House = Core.service("house");
const Jobs = Core.service("jobs");
const Money = Core.service("money");
const Admin = Core.service("admin");

const RESOURCE = "rw-panel";
const PREFECT = "prefect";
const REASON_MIN = 5;
const REASON_MAX = 200;
const BAN_HOURS_MAX = 87600;
const PURSES = new Set(["pouch", "account"]);
const HOUSES = ["gryffindor", "hufflepuff", "ravenclaw", "slytherin"];

const Locale = Core.locale(RESOURCE);
const ORIGIN = Locale.text("reason.panel");

let serial = 0;

function houseName(house) {
  return Locale.text(`houses.${house}`);
}

function demandCharacter(target) {
  return demand(Characters.active(target), Locale.text("character.none"));
}

function readReason(data) {
  return demand(readText(data.reason, REASON_MIN, REASON_MAX), Locale.text("reason.range", { min: REASON_MIN, max: REASON_MAX }));
}

function tellTarget(player, target, text) {
  if (target.id !== player.id) target.sendChat(text);
}

function signed(amount) {
  return `${amount > 0 ? "+" : ""}${amount}`;
}

async function goTo({ player, target }) {
  await Admin.goTo(player, target, ORIGIN);
  return Locale.text("character.reached", { name: Log.nameOf(target) });
}

async function bring({ player, target }) {
  await Admin.bring(player, target, ORIGIN);
  return Locale.text("character.brought", { name: Log.nameOf(target) });
}

async function freeze({ player, target }) {
  if (!(await Admin.freeze(player, target, ORIGIN))) throw new Refusal(Locale.text("character.freezeRejected"));
  return Locale.text("character.frozen", { name: Log.nameOf(target) });
}

async function unfreeze({ player, target }) {
  await Admin.unfreeze(player, target, ORIGIN);
  return Locale.text("character.unfrozen", { name: Log.nameOf(target) });
}

function wake(target) {
  const character = Characters.active(target);
  if (!character || !Core.has("downed") || !Downed.is(character.id)) return false;
  return Downed.revive(target, { module: RESOURCE, reason: ORIGIN });
}

async function heal({ player, target }) {
  const name = Log.nameOf(target);
  if (wake(target)) {
    await Log.write(player, "revive", target, "");
    return Locale.text("character.revived", { name });
  }
  if (!target.isDead()) {
    target.setHealth("max");
    await Log.write(player, "heal", target, "");
    return Locale.text("character.healed", { name });
  }
  if (!target.revive({ health: "max" })) throw new Refusal(Locale.text("character.reviveRunning"));
  await Log.write(player, "revive", target, "");
  return Locale.text("character.revived", { name });
}

async function warn({ player, target, data }) {
  const reason = readReason(data);
  await Admin.warn(player, target, reason);
  target.sendChat(Locale.text("character.warning", { reason }));
  return Locale.text("character.warned", { name: Log.nameOf(target) });
}

async function kick({ player, target, data }) {
  const reason = readReason(data);
  const name = Log.nameOf(target);
  await Admin.kick(player, target, reason);
  return Locale.text("character.kicked", { name });
}

async function ban({ player, target, data }) {
  const reason = readReason(data);
  const hours = demand(readInteger(data.hours, 0, BAN_HOURS_MAX), Locale.text("character.banHours", { max: BAN_HOURS_MAX }));
  const name = Log.nameOf(target);
  await Admin.ban(player, target, reason, hours);
  return hours ? Locale.plural("character.banned", hours, { name }) : Locale.text("character.bannedForGood", { name });
}

async function setHouse({ player, target, data }) {
  const character = demandCharacter(target);
  const house = demand(data.house === "" || HOUSES.includes(data.house) ? data.house : null, Locale.text("house.unknown"));
  const context = { module: RESOURCE, actor: player, reason: ORIGIN };
  if (house) await House.set(target, house, context);
  else await House.clear(target, context);
  Players.forget(character.id);
  const values = { name: character.name, house: house ? houseName(house) : "" };
  tellTarget(player, target, Locale.text(house ? "house.setNotice" : "house.clearedNotice", values));
  await Log.write(player, "house", target, house ? houseName(house) : Locale.text("house.none"));
  return Locale.text(house ? "house.set" : "house.cleared", values);
}

async function changePosition(character, job, grade, position, context) {
  if (grade === null) await Jobs.dismiss(character.id, job.id, context);
  else if (position) await Jobs.setGrade(character.id, job.id, grade, context);
  else await Jobs.hire(character.id, job.id, grade, context);
}

async function setJob({ player, target, data }) {
  const character = demandCharacter(target);
  const job = demand(Players.readJobs().find((entry) => entry.id === data.job), Locale.text("job.unknown"));
  const rank = data.grade === null ? null : job.grades.find((entry) => entry.grade === data.grade);
  if (rank === undefined) throw new Refusal(Locale.text("job.unknownGrade"));
  const position = (await Jobs.positions(character.id)).find((entry) => entry.job === job.id);
  if (!rank && !position) throw new Refusal(Locale.text("job.notHeld", { name: character.name }));
  const context = { module: RESOURCE, reason: Locale.text("reason.job", { account: player.accountId }) };
  await changePosition(character, job, rank ? rank.grade : null, position, context);
  Players.forget(character.id);
  const values = { name: character.name, job: job.name, grade: rank ? rank.name : "" };
  tellTarget(player, target, Locale.text(rank ? "job.setNotice" : "job.removedNotice", values));
  await Log.write(player, "job", target, Locale.text(rank ? "job.logSet" : "job.logRemoved", values));
  return Locale.text(rank ? "job.set" : "job.removed", values);
}

async function setPrefect({ player, target, data }) {
  const character = demandCharacter(target);
  const on = demand(typeof data.on === "boolean" ? data.on : null, Locale.text("prefect.invalid"));
  if (on) await Groups.set(character.id, PREFECT, 1, RESOURCE);
  else await Groups.remove(character.id, PREFECT);
  const values = { name: character.name };
  tellTarget(player, target, Locale.text(on ? "prefect.onNotice" : "prefect.offNotice", values));
  await Log.write(player, "prefect", target, Locale.text(on ? "prefect.logOn" : "prefect.logOff"));
  return Locale.text(on ? "prefect.on" : "prefect.off", values);
}

function demandStill(target, character) {
  if (!Characters.isActive(target, character.id)) throw new Refusal(Locale.text("character.gone", { name: character.name }));
}

async function bookPouch(target, character, amount) {
  if (amount > 0) {
    await Money.give(target, amount);
    return;
  }
  const held = await Money.cash(target);
  demandStill(target, character);
  if (held < -amount) throw new Refusal(Locale.plural("money.pouchShort", held));
  await Money.take(target, -amount);
}

async function bookAccount(player, target, character, amount, reason) {
  const account = await Money.account(target);
  demandStill(target, character);
  if (amount < 0 && account.balance < -amount) throw new Refusal(Locale.plural("money.accountShort", account.balance));
  serial += 1;
  const context = {
    module: RESOURCE,
    reference: `${RESOURCE}:${character.id}:${Date.now().toString(36)}:${serial}`,
    actor: player,
    memo: reason,
  };
  if (amount > 0) await Money.credit(account.id, amount, context);
  else await Money.debit(account.id, -amount, context);
}

async function bookMoney({ player, target, data }) {
  const character = demandCharacter(target);
  const purse = demand(PURSES.has(data.where) ? data.where : null, Locale.text("money.where"));
  const amount = demand(readInteger(data.amount, -limits.money, limits.money) || null, Locale.text("money.range", { max: limits.money }));
  const reason = readReason(data);
  if (purse === "pouch") await bookPouch(target, character, amount);
  else await bookAccount(player, target, character, amount, reason);
  await Log.write(player, "money", target, Locale.text(`money.log.${purse}`, { amount: signed(amount), reason }));
  return Locale.plural(`money.${amount > 0 ? "given" : "taken"}.${purse}`, Math.abs(amount), { name: character.name });
}

const CHARACTER = new Map([
  ["go-to", { permission: "travel", run: goTo }],
  ["bring", { permission: "travel", run: bring }],
  ["freeze", { permission: "freeze", run: freeze }],
  ["unfreeze", { permission: "freeze", run: unfreeze }],
  ["heal", { permission: "heal", run: heal }],
  ["warn", { permission: "warn", run: warn }],
  ["kick", { permission: "kick", run: kick }],
  ["ban", { permission: "ban", run: ban }],
  ["house", { permission: "house", service: "house", run: setHouse }],
  ["job", { permission: "jobs", service: "jobs", run: setJob }],
  ["prefect", { permission: "prefect", service: "groups", run: setPrefect }],
  ["money", { permission: "money", service: "money", run: bookMoney }],
]);

module.exports = { CHARACTER, HOUSES, houseName, signed, demandCharacter, tellTarget };
