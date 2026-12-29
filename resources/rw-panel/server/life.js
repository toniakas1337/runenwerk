// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { Refusal, readText, readInteger, demand, settle } = require("./validate.js");
const { demandCharacter, tellTarget } = require("./character.js");
const Log = require("./log.js");

const Characters = Core.service("characters");
const Downed = Core.service("downed", ["is", "knockOut"]);
const Inventory = Core.service("inventory", ["describe", "search", "give"]);
const Needs = Core.service("needs", ["get", "feed"]);
const Paper = Core.service("paper", ["roleOf", "appoint", "dismiss"]);
const School = Core.service("school", ["file", "setYear", "setTopic", "setTeaching"]);

const RESOURCE = "rw-panel";
const CHIEF = "chief";
const LEVEL_MAX = 100;
const YEAR_MAX = 20;
const ITEM_MAX = 80;
const AMOUNT_MAX = 100;
const SEARCH_MIN = 2;
const SEARCH_MAX = 40;
const MATCHES = 40;

const Locale = Core.locale(RESOURCE);
const CONTEXT = { module: RESOURCE, reason: Locale.text("reason.panel") };

function readLevel(value, current) {
  if (value === undefined) return current;
  return demand(readInteger(value, 0, LEVEL_MAX), Locale.text("needs.range", { max: LEVEL_MAX }));
}

function readSwitch(value) {
  return demand(typeof value === "boolean" ? value : null, Locale.text("switch.invalid"));
}

function readId(value) {
  return demand(readText(value, 1, ITEM_MAX), Locale.text("school.unknown"));
}

async function setNeeds({ player, target, data }) {
  const { name } = demandCharacter(target);
  const now = demand(Needs.get(target), Locale.text("needs.notReady"));
  const hunger = readLevel(data.hunger, now.hunger) - now.hunger;
  const thirst = readLevel(data.thirst, now.thirst) - now.thirst;
  const view = demand(Needs.feed(target, { hunger, thirst, reason: RESOURCE }), Locale.text("needs.notReady"));
  const values = { name, hunger: view.hunger, thirst: view.thirst };
  await Log.write(player, "needs", target, Locale.text("needs.log", values));
  return Locale.text("needs.set", values);
}

async function knockOut({ player, target }) {
  const { name } = demandCharacter(target);
  if (!Downed.knockOut(target, CONTEXT)) throw new Refusal(Locale.text("downed.already", { name }));
  await Log.write(player, "knock-out", target, "");
  return Locale.text("downed.done", { name });
}

async function giveItem({ player, target, data }) {
  const { name } = demandCharacter(target);
  const wanted = demand(readText(data.item, 1, ITEM_MAX), Locale.text("item.unknown"));
  const found = demand(Inventory.describe(wanted), Locale.text("item.unknown"));
  const max = Math.min(AMOUNT_MAX, found.limit ?? AMOUNT_MAX);
  const amount = demand(readInteger(data.amount, 1, max), Locale.text("item.range", { max }));
  const values = { name, item: found.name, amount };
  if (!(await Inventory.give(target, found.item, amount, CONTEXT))) throw new Refusal(Locale.text("item.noRoom", values));
  tellTarget(player, target, Locale.text("item.notice", values));
  await Log.write(player, "item", target, Locale.text("item.log", { ...values, id: found.item }));
  return Locale.text("item.given", values);
}

async function setChief({ player, target, data }) {
  const character = demandCharacter(target);
  const on = readSwitch(data.on);
  const text = settle(await (on ? Paper.appoint(player, character.id) : Paper.dismiss(player, character.id)));
  await Log.write(player, "chief", target, Locale.text(on ? "switch.on" : "switch.off"));
  return text;
}

async function changeSchool(player, target, action, run) {
  const text = settle(await run(demandCharacter(target).id));
  await Log.write(player, action, target, text);
  return text;
}

async function setYear({ player, target, data }) {
  const year = demand(readInteger(data.year, 1, YEAR_MAX), Locale.text("school.unknown"));
  return changeSchool(player, target, "year", (id) => School.setYear(player, id, year));
}

async function setTopic({ player, target, data }) {
  const [topic, on] = [readId(data.topic), readSwitch(data.on)];
  return changeSchool(player, target, "topic", (id) => School.setTopic(player, id, topic, on));
}

async function setTeaching({ player, target, data }) {
  const [subject, on] = [readId(data.subject), readSwitch(data.on)];
  return changeSchool(player, target, "teaching", (id) => School.setTeaching(player, id, subject, on));
}

async function read(target, permissions) {
  const character = Characters.active(target);
  const may = (permission, service, part) => Boolean(character) && permissions.includes(permission) && Core.has(service, part);
  return {
    needs: may("heal", "needs", "feed") ? Needs.get(target) : null,
    chief: may("school", "paper", "roleOf") ? Paper.roleOf(character.id) === CHIEF : null,
    school: may("school", "school", "file") ? await School.file(character) : null,
  };
}

async function readItems(player, data) {
  const text = readText(data.text, SEARCH_MIN, SEARCH_MAX);
  return { what: "items", text: data.text, items: text ? await Inventory.search(text, MATCHES) : [] };
}

const LIFE = new Map([
  ["needs", { permission: "heal", service: "needs", part: "feed", run: setNeeds }],
  ["knock-out", { permission: "world", service: "downed", part: "knockOut", run: knockOut }],
  ["item", { permission: "inventory", service: "inventory", part: "search", run: giveItem }],
  ["chief", { permission: "school", service: "paper", part: "appoint", run: setChief }],
  ["year", { permission: "school", service: "school", part: "setYear", run: setYear }],
  ["topic", { permission: "school", service: "school", part: "setTopic", run: setTopic }],
  ["teaching", { permission: "school", service: "school", part: "setTeaching", run: setTeaching }],
]);

module.exports = { LIFE, read, readItems };
