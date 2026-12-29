// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const Characters = Core.service("characters");
const Money = Core.service("money", ["cash", "give", "take"]);
const Config = require("./defaults.js");
const Values = require("./values.js");
const Food = require("./food.js");
const Tables = require("./tables.js");
const Meals = require("./meals.js");
const { report, send, say } = require("./util.js");

const { RESOURCE, MINUTE_MS } = Config;
const OPEN = "rw-needs:open";
const STATE = "rw-needs:state";
const ERROR = "rw-needs:error";
const OFF = "rw-needs:off";
const NO_CASH = "money:insufficient-cash";
const FOOD = "food";

const Locale = Core.locale(RESOURCE);
const pageTexts = { locale: Locale.code, texts: Locale.table("page.") };
const opened = new Map();
const busy = new Set();

function hasMoney() {
  return Core.has("money");
}

function priceOf(item) {
  return hasMoney() ? item.price : 0;
}

function describeTable(table) {
  if (!table) return null;
  if (table.kind === Tables.HALL) return { kind: table.kind, isMeal: Meals.isRunning(), snackUpTo: Config.snackUpTo };
  const offers = Food.menu().map((item) => ({ ...item, price: priceOf(item), canPack: Food.hasInventory() && priceOf(item) > 0 }));
  return { kind: table.kind, offers };
}

async function readState(player, isStaff) {
  const [provisions, cash] = await Promise.all([Food.carried(player), hasMoney() ? Money.cash(player) : null]);
  const view = Values.get(player);
  if (!view) return null;
  return {
    ...view,
    fedFrom: Config.fedFrom,
    bonusMinutes: Math.max(0, Math.ceil((view.fedUntil - Date.now()) / MINUTE_MS)),
    provisions,
    cash,
    table: describeTable(Tables.at(player)),
    meals: Meals.describe(),
    staff: isStaff ? { tables: Tables.list() } : null,
  };
}

function close(player, message) {
  opened.delete(player.id);
  send(player, OFF, { message });
}

function reject(player, message) {
  send(player, ERROR, { message });
}

async function open(player, wantsStaff) {
  const character = Characters.active(player);
  if (!character || !Values.get(player)) {
    say(player, Locale.text("window.noCharacter"));
    return;
  }
  const isStaff = wantsStaff && (await Tables.canManage(player));
  if (wantsStaff && !isStaff) {
    say(player, Locale.text("staff.notAllowed"));
    return;
  }
  const state = await readState(player, isStaff);
  if (!state || !Characters.isActive(player, character.id)) return;
  opened.set(player.id, { characterId: character.id, isStaff });
  send(player, OPEN, { ...pageTexts, ...state });
}

async function eat(player, data) {
  const item = await Food.eat(player, String(data.item ?? ""));
  return item ? { message: Locale.text("window.ate", { item: item.name }) } : { error: Locale.text("window.missing") };
}

function helpYourself(player) {
  const table = Tables.at(player);
  if (table?.kind !== Tables.HALL) return { error: Locale.text("window.left") };
  if (Meals.isRunning()) {
    Meals.join(player, true);
    Food.gesture(player, FOOD);
    return { message: Locale.text("window.feast") };
  }
  const view = Values.get(player);
  if (view.hunger >= Config.snackUpTo && view.thirst >= Config.snackUpTo) return { message: Locale.text("window.snackDone") };
  Values.fill(player, { upTo: Config.snackUpTo }, "snack", true);
  Food.gesture(player, FOOD);
  return { message: Locale.text("window.snack") };
}

async function pay(player, price) {
  if (price <= 0) return true;
  try {
    if ((await Money.cash(player)) < price) return false;
    await Money.take(player, price);
    return true;
  } catch (err) {
    if (err?.code !== NO_CASH) throw err;
    return false;
  }
}

async function packUp(player, item, price) {
  const isPacked = await Food.pack(player, item).catch((err) => {
    report(err);
    return false;
  });
  if (isPacked) return { message: Locale.text("window.packed", { item: item.name }) };
  await Money.give(player, price);
  return { error: Locale.text("window.noRoom") };
}

async function order(player, data) {
  const table = Tables.at(player);
  const item = Food.get(String(data.item ?? ""));
  if (table?.kind !== Tables.INN || !item) return { error: Locale.text("window.left") };
  const price = priceOf(item);
  const wantsPacked = data.pack === true;
  if (wantsPacked && (price <= 0 || !Food.hasInventory())) return { error: Locale.text("window.onlyHere") };
  if (!(await pay(player, price))) return { error: Locale.text("window.noCash") };
  if (wantsPacked) return packUp(player, item, price);
  Food.consume(player, item, true);
  return { message: Locale.text("window.ate", { item: item.name }) };
}

function word({ text, error, values }) {
  return error ? { error: Locale.text(error, values) } : { message: Locale.text(text, values) };
}

async function setTable(player, data, session) {
  if (!session.isStaff || !(await Tables.canManage(player))) return { error: Locale.text("staff.notAllowed") };
  return word(await Tables.set(player, String(data.kind ?? ""), ""));
}

async function removeTable(player, data, session) {
  if (!session.isStaff || !(await Tables.canManage(player))) return { error: Locale.text("staff.notAllowed") };
  return word(await Tables.remove(player, String(data.name ?? "")));
}

const ACTIONS = new Map([
  ["eat", eat],
  ["help", async (player) => helpYourself(player)],
  ["order", order],
  ["table-set", setTable],
  ["table-remove", removeTable],
]);

async function answer(player, session, result) {
  if (result.error) {
    reject(player, result.error);
    return;
  }
  const state = await readState(player, session.isStaff);
  if (state) send(player, STATE, { ...state, message: result.message });
  else close(player, "");
}

function request(player, data) {
  const run = ACTIONS.get(data?.action);
  const session = opened.get(player.id);
  const character = Characters.active(player);
  if (!run || !session || session.characterId !== character?.id || !Values.get(player)) {
    close(player, "");
    return;
  }
  if (busy.has(player.id)) {
    reject(player, Locale.text("window.tooFast"));
    return;
  }
  busy.add(player.id);
  run(player, data, session)
    .then((result) => answer(player, session, result))
    .catch((err) => {
      report(err);
      reject(player, Locale.text("window.failed"));
    })
    .finally(() => busy.delete(player.id));
}

function forget(player) {
  if (!player) return;
  opened.delete(player.id);
  busy.delete(player.id);
}

function leave(player) {
  if (opened.has(player.id)) close(player, "");
  forget(player);
}

module.exports = { open, request, forget, leave };
