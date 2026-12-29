// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { RESOURCE, SECOND_MS, rent } = require("./config.js");
const { Locale, report, safe, refuse, explain, limitKey, send, inform } = require("./base.js");
const Chest = require("./chest.js");
const Fights = require("./fights.js");
const Inside = require("./inside.js");
const Keys = require("./keys.js");
const Knock = require("./knock.js");
const Lease = require("./lease.js");
const Lodgings = require("./lodgings.js");
const Log = require("./log.js");
const Rooms = require("./rooms.js");
const Setup = require("./setup.js");
const Spots = require("./spots.js");
const Staff = require("./staff.js");
const Stored = require("./stored.js");
const Tables = require("./tables.js");
const Tenancies = require("./tenancies.js");
const Way = require("./way.js");
const Windows = require("./windows.js");

const Characters = Core.service("characters");

const SERVICES = ["characters", "db", "notify", "inventory", "money", "world"];
const COMMANDS = ["lodging", "lodgings"];
const DATA_MAX = 2000;
const WATCH_MS = 2 * SECOND_MS;

const orders = Core.limiter({ amount: 16, windowMs: 4000 });
const openings = Core.limiter({ amount: 8, windowMs: 6000 });
const busy = new Set();
let isReady = false;

function readOrder(raw) {
  if (typeof raw === "string" && raw.length > DATA_MAX) return null;
  try {
    const order = typeof raw === "string" ? JSON.parse(raw) : raw;
    return typeof order?.action === "string" ? order : null;
  } catch {
    return null;
  }
}

async function rentHere(player, character, order) {
  const text = await Lease.rent(player, character, order);
  Windows.change(player, { mode: "home", lodgingId: undefined });
  Way.clear(player);
  return text;
}

function turnOutGuests(player, character, { id }) {
  Keys.demandOwn(character, id);
  const guests = Inside.within(id).filter(({ role }) => role === Inside.GUEST);
  if (!guests.length) refuse("inside.noGuests");
  Inside.turnOut(guests, "inside.sentOut");
  return Locale.text("inside.guestsOut");
}

async function inspect(player, character, order) {
  const text = await Staff.inspect(player, character, order);
  Windows.change(player, { inspected: order.id });
  return text;
}

async function visit(player, character, order) {
  await Staff.visit(player, character, order);
  Windows.close(player);
}

const ACTIONS = {
  home: {
    look: () => undefined,
    pay: Lease.pay,
    notice: Lease.give,
    giveKey: Keys.give,
    takeKey: Keys.take,
    returnKey: Keys.handBack,
    allowChest: Keys.allowChest,
    turnOut: turnOutGuests,
    way: Way.show,
    fetch: Stored.fetch,
  },
  offer: { rent: rentHere },
  chest: { put: Chest.put, take: Chest.take },
  staff: {
    createRoom: Staff.createRoom,
    moveEntry: Staff.moveEntry,
    placeChest: Staff.placeChest,
    removeRoom: Staff.removeRoom,
    create: Staff.create,
    change: Staff.change,
    moveDoor: Staff.moveDoor,
    end: Staff.end,
    remove: Staff.remove,
    inspect,
    visit,
    closeInspection: (player) => Windows.change(player, { inspected: 0 }),
  },
};

function refreshOthers(player, view) {
  if (view.mode === "chest") {
    const lodgingId = Inside.of(player)?.lodgingId;
    Windows.refreshOthers(player, (other, neighbour) => other.mode === "chest" && Inside.of(neighbour)?.lodgingId === lodgingId);
    return;
  }
  Windows.refreshOthers(player, ({ mode }) => mode === "home" || mode === "offer");
}

async function act(player, character, view, order) {
  const actions = ACTIONS[view.mode];
  if (!Object.hasOwn(actions, order.action)) return;
  const text = await actions[order.action](player, character, order);
  await Windows.refresh(player, text);
  if (text) refreshOthers(player, view);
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
    await act(player, character, view, order);
  } catch (err) {
    await Windows.refresh(player, "", explain(err)).catch((failure) => Windows.closeBroken(player, failure));
  } finally {
    busy.delete(player.id);
    send(player, "settled");
  }
}

async function attempt(player, run) {
  if (!openings.allow(limitKey(player)) || busy.has(player.id)) return;
  busy.add(player.id);
  try {
    const character = Characters.active(player) ?? refuse("noCharacter");
    if (!isReady) refuse("notReady");
    await run(character);
  } catch (err) {
    inform(player, explain(err), "warning");
  } finally {
    busy.delete(player.id);
  }
}

async function atDoor(player, character, lodgingId) {
  const lodging = Lodgings.demand(lodgingId);
  if (!Lodgings.isAt(player, lodging)) refuse("door.left");
  Way.reach(player, lodgingId);
  if (!Tenancies.of(lodgingId)) {
    await Windows.show(player, { mode: "offer", lodgingId });
    return;
  }
  if (!Tenancies.access(character.id, lodgingId)) {
    Knock.at(player, character, lodging).catch((err) => inform(player, explain(err), "warning"));
    return;
  }
  Windows.close(player);
  await Inside.enter(player, character, lodging, Inside.RESIDENT);
}

async function atInside(player, character, what) {
  const entry = Inside.of(player);
  if (!entry) refuse("inside.notYours");
  if (entry.isMoving) return;
  if (what === "chest") {
    await Windows.show(player, { mode: "chest" });
    return;
  }
  Windows.close(player);
  await Inside.leave(entry);
}

function use(player, what, lodgingId) {
  return attempt(player, (character) => {
    const isOutside = what === "door" && !Inside.of(player);
    return isOutside ? atDoor(player, character, lodgingId) : atInside(player, character, what);
  });
}

function openStaff(player) {
  return attempt(player, () => Windows.show(player, { mode: "staff" }));
}

function command(player, word) {
  return word === "manage" ? openStaff(player) : attempt(player, () => Windows.show(player, { mode: "home" }));
}

function refreshAll() {
  Windows.refreshOthers(null, ({ mode }) => mode !== "staff");
}

function leaveWindow({ player }) {
  if (Windows.of(player)?.mode === "chest") Windows.close(player);
}

async function arrive({ player, character }) {
  if (!isReady || !character) return;
  await Inside.wake(player, character);
  await Lease.welcome(player, character.id);
}

async function part(player) {
  if (!player) return;
  Windows.close(player);
  Way.clear(player);
  Knock.forget(player);
  await Inside.note(player);
}

async function depart(player) {
  await part(player);
  if (player) Fights.forget(player.id);
}

async function setUp() {
  await Tables.create();
  await Rooms.load();
  await Tenancies.load();
  await Chest.repair();
  Inside.setUp(leaveWindow);
  Lease.setUp(refreshAll);
  Spots.setUp(safe(use));
  await Lodgings.setUp(safe(use));
  Setup.register({ open: openStaff });
  isReady = true;
  for (const session of Characters.sessions()) arrive(session).catch(report);
  setInterval(safe(Inside.tick), WATCH_MS);
  setInterval(safe(Lease.tick), rent.checkMs);
  console.info(`[${RESOURCE}] ${Lodgings.all().length} lodgings behind ${Rooms.all().length} rooms, ${Tenancies.all().length} rented`);
  await Lease.payOwed().catch(report);
  await Lease.tick();
  await Log.sweep();
}

Fights.setUp();

Events.onClient(`${RESOURCE}:do`, safe(serve));
Events.onClient(`${RESOURCE}:close`, safe(Windows.forget));

Events.on(
  "chatCommand",
  safe((player, message, typed) => {
    const name = String(typed).toLowerCase();
    if (!COMMANDS.includes(name)) return undefined;
    const words = String(message ?? "").trim().toLowerCase().split(/\s+/).filter(Boolean);
    return command(player, words[0]?.replace(/^\//, "") === name ? words[1] : words[0]);
  }),
);

Events.on("rw:character:ready", safe(arrive));
Events.on("rw:character:gone", safe(({ player }) => part(player)));
Events.on("rw:session:gone", safe(({ player }) => part(player)));
Events.on("playerDisconnected", safe(depart));
Events.on(
  "resourceStop",
  safe((name) => {
    if (name && name !== RESOURCE) return undefined;
    isReady = false;
    return Inside.cleanUp();
  }),
);

Core.when(RESOURCE, SERVICES, setUp);
