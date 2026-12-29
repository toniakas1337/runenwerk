// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { RESOURCE } = require("./config.js");
const { Locale, DAY_MS, report, safe, refuse, explain, plays, limitKey, send, inform } = require("./base.js");
const Actions = require("./actions.js");
const Entrance = require("./entrance.js");
const Fights = require("./fights.js");
const Founding = require("./founding.js");
const Ledger = require("./ledger.js");
const Log = require("./log.js");
const Notices = require("./notices.js");
const Room = require("./room.js");
const Setup = require("./setup.js");
const Signal = require("./signal.js");
const Staff = require("./staff.js");
const Store = require("./store.js");
const Succession = require("./succession.js");
const Tables = require("./tables.js");
const { inTurn } = require("./turns.js");
const Windows = require("./windows.js");

const Characters = Core.service("characters");

const SERVICES = ["characters", "db", "notify", "money", "world"];
const COMMAND = "society";
const DATA_MAX = 6000;

const orders = Core.limiter({ amount: 14, windowMs: 4000 });
const openings = Core.limiter({ amount: 6, windowMs: 6000 });
const uses = Core.limiter({ amount: 1, windowMs: 3000 });
const busy = new Set();
let isReady = false;

function readOrder(raw) {
  if (typeof raw === "string" && raw.length > DATA_MAX) return null;
  try {
    const order = typeof raw === "string" ? JSON.parse(raw) : raw;
    return order && typeof order === "object" && typeof order.action === "string" ? order : null;
  } catch {
    return null;
  }
}

function runOwn(player, character, order) {
  const { society } = Store.demand(order.society, character.id);
  return inTurn(society.id, async () => {
    const own = Store.demand(order.society, character.id);
    const result = await Actions.OWN[order.action](player, character, own, order);
    if (typeof result === "string" && result) Windows.refreshMembers(society, player.id);
    return result;
  });
}

function runStaff(player, character, view, order) {
  const run = () => Actions.STAFF[order.action](player, character, order, view);
  return order.action === "look" ? run() : inTurn(view.chosenId, run);
}

function perform(player, character, view, order) {
  if (view.mode === "staff") return Object.hasOwn(Actions.STAFF, order.action) ? runStaff(player, character, view, order) : undefined;
  if (Object.hasOwn(Actions.COMMON, order.action)) return Actions.COMMON[order.action](player, character, order);
  return Object.hasOwn(Actions.OWN, order.action) ? runOwn(player, character, order) : undefined;
}

async function follow(player, run) {
  try {
    const result = await run();
    if (result?.isDone) Windows.close(player);
    else await Windows.refresh(player);
  } catch (err) {
    await Windows.refresh(player, "", explain(err));
  }
}

async function answer(player, result) {
  if (result === undefined) return;
  if (typeof result === "string") {
    await Windows.refresh(player, result);
    return;
  }
  if (result.isDone) Windows.close(player);
  if (result.mode) Windows.turn(player, result);
  if (result.change) Windows.turn(player, result.change);
  if (!result.isDone) await Windows.refresh(player, result.text);
  if (result.run) follow(player, result.run).catch(report);
}

async function serve(player, raw) {
  const order = readOrder(raw);
  const view = Windows.of(player);
  const character = Characters.active(player);
  if (!isReady || !order || !view || !character) {
    if (!view) send(player, "close");
    return;
  }
  if (busy.has(player.id) || !orders.allow(limitKey(player))) {
    send(player, "settled", { text: Locale.text("tooFast") });
    return;
  }
  busy.add(player.id);
  try {
    await answer(player, await perform(player, character, view, order));
  } catch (err) {
    await Windows.refresh(player, "", explain(err)).catch((failure) => {
      Windows.close(player);
      inform(player, explain(failure), "error");
    });
  } finally {
    busy.delete(player.id);
    send(player, "settled");
  }
}

async function open(player, choose) {
  if (!openings.allow(limitKey(player))) return;
  try {
    const character = Characters.active(player) ?? refuse("noCharacter");
    if (!isReady) refuse("notReady");
    await Windows.show(player, await choose(character));
  } catch (err) {
    inform(player, explain(err), "error");
  }
}

async function use(player) {
  const character = Characters.active(player);
  if (!isReady || !character || !uses.allow(limitKey(player))) return;
  try {
    if (Room.isInRoom(player)) await Room.leave(player);
    else await Entrance.use(player, character);
  } catch (err) {
    inform(player, explain(err), "error");
  }
}

function openStaff(player) {
  return open(player, (own) => Staff.open(player, own));
}

function command(player, word) {
  const character = Characters.active(player);
  if (word === "sign") return isReady && character ? Signal.give(player, character) : undefined;
  if (word === "manage") return openStaff(player);
  return open(player, () => ({ mode: "society", societyId: null }));
}

function arrive({ player, character }) {
  if (!isReady || !plays(player, character.id)) return undefined;
  Room.meetCharacter(player, character);
  return Store.seen(character);
}

function leave(player) {
  if (!player) return;
  Windows.close(player);
  Entrance.hide(player);
  Room.dropCharacter(player);
}

function showFounded(players) {
  for (const player of players) Windows.refresh(player).catch(report);
}

async function keepOrder() {
  await Succession.run();
  await Notices.sweep();
  await Log.sweep();
  await Store.sweep();
}

async function setUp() {
  await Tables.create();
  await Ledger.resume();
  await Store.load();
  Founding.setUp(showFounded);
  Fights.setUp();
  Room.setUp();
  Entrance.setUp();
  Setup.register({ open: openStaff });
  isReady = true;
  console.info(`[${RESOURCE}] ${Store.all().length} societies`);
  setInterval(safe(keepOrder), DAY_MS / 4);
  await keepOrder();
}

Events.onClient(`${RESOURCE}:do`, safe(serve));
Events.onClient(`${RESOURCE}:use`, safe(use));
Events.onClient(`${RESOURCE}:close`, safe(Windows.forget));

Events.on(
  "chatCommand",
  safe((player, message, typed) => {
    if (String(typed).toLowerCase() !== COMMAND) return undefined;
    const words = String(message ?? "").trim().toLowerCase().split(/\s+/).filter(Boolean);
    return command(player, words[0]?.replace(/^\//, "") === COMMAND ? words[1] : words[0]);
  }),
);

Events.on("rw:character:ready", safe(arrive));
Events.on("rw:character:gone", safe(({ player }) => leave(player)));
Events.on("rw:session:gone", safe(({ player }) => leave(player)));
Events.on(
  "playerDisconnected",
  safe((player) => {
    if (!player) return;
    leave(player);
    Room.forget(player);
    Fights.forget(player.id);
  }),
);

Core.when(RESOURCE, SERVICES, setUp);
