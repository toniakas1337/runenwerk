// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { RESOURCE, SECOND_MS, floo } = require("./config.js");
const { Locale, safe, refuse, explain, plays, limitKey, send, inform } = require("./base.js");
const Fights = require("./fights.js");
const Journeys = require("./journeys.js");
const Known = require("./known.js");
const Ledger = require("./ledger.js");
const MapTravel = require("./maptravel.js");
const Places = require("./places.js");
const Setup = require("./setup.js");
const Tables = require("./tables.js");
const Views = require("./views.js");

const Characters = Core.service("characters");

const SERVICES = ["characters", "db", "notify", "money", "world"];
const DATA_MAX = 1000;
const RIDE_WORLDS = 71000;
const COMMANDS = new Map([
  ["floo", Places.FIREPLACE],
  ["carriage", Places.STOP],
]);

const orders = Core.limiter({ amount: 12, windowMs: 4000 });
const openings = Core.limiter({ amount: 6, windowMs: 6000 });
const windows = new Map();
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

function close(player) {
  if (player && windows.delete(player.id)) send(player, "close");
}

async function refresh(player, character, view, { text = "", error = "" }) {
  const state = await Views.read(player, character, view);
  if (windows.get(player.id) === view && plays(player, character.id)) send(player, "state", { view: state, text, error });
}

async function goByFloo(player, character, { to }, view) {
  const from = Places.demand(view.placeId);
  const target = Places.demand(to);
  if (target.kind !== Places.FIREPLACE || target.id === from.id || !Known.knows(character.id, target)) refuse("floo.unknown");
  if (target.spot.area.toLowerCase() !== from.spot.area.toLowerCase()) refuse("floo.unknown");
  await Journeys.start(player, character, { kind: Journeys.FLOO, from, to: target, price: floo.price, waitMs: floo.waitMs });
  windows.delete(player.id);
}

async function goByCarriage(player, character, { to, price }, view) {
  const from = Places.demand(view.placeId);
  const line = Places.linesFrom(from.id).find((row) => row.to.id === to) ?? refuse("line.gone");
  if (price !== line.price) refuse("line.priceChanged");
  const world = RIDE_WORLDS + line.id * 2 + (from.id < to ? 0 : 1);
  await Journeys.start(player, character, { kind: Journeys.CARRIAGE, from, to: line.to, price: line.price, waitMs: line.seconds * SECOND_MS, world });
  windows.delete(player.id);
}

async function removePlace(player, order) {
  const text = await Places.remove(player, order);
  for (const { player: other } of Characters.sessions()) {
    if (windows.get(other.id)?.placeId !== order.id) continue;
    close(other);
    inform(other, Locale.text("place.gone"), "warning");
  }
  return text;
}

const STAFF = {
  create: Places.create,
  change: Places.change,
  move: Places.move,
  remove: removePlace,
  link: Places.link,
  unlink: Places.unlink,
};

async function act(player, character, view, order) {
  if (view.mode !== "staff") {
    if (order.action !== "go") return "";
    await (view.mode === "floo" ? goByFloo : goByCarriage)(player, character, order, view);
    return "";
  }
  if (!Object.hasOwn(STAFF, order.action)) return "";
  if (!(await Views.mayManage(player))) refuse("place.notAllowed");
  return STAFF[order.action](player, order);
}

async function serve(player, raw) {
  const order = readOrder(raw);
  const view = windows.get(player.id);
  const character = Characters.active(player);
  if (!isReady || !order || !view || !character) {
    if (!view && !Journeys.isTravelling(player)) send(player, "close");
    return;
  }
  if (busy.has(player.id) || !orders.allow(limitKey(player))) {
    send(player, "settled", { text: Locale.text("tooFast") });
    return;
  }
  busy.add(player.id);
  try {
    const text = await act(player, character, view, order);
    if (windows.get(player.id) === view) await refresh(player, character, view, { text });
  } catch (err) {
    const error = explain(err);
    await refresh(player, character, view, { error }).catch(() => {
      close(player);
      inform(player, error, "error");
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
    if (Journeys.isTravelling(player)) refuse("journey.underway");
    const view = await choose(character);
    windows.set(player.id, view);
    const state = await Views.read(player, character, view);
    if (windows.get(player.id) === view && plays(player, character.id)) send(player, "open", { ...Views.codes(), view: state });
  } catch (err) {
    windows.delete(player.id);
    inform(player, explain(err), "warning");
  }
}

function openPlace(player, placeId) {
  return open(player, async (character) => {
    const place = Places.demand(placeId);
    if (!Places.isAt(player, place)) refuse("journey.left");
    if (place.kind === Places.STOP) return { mode: "stop", placeId };
    await Known.load(player, character.id);
    await Known.learn(player, character.id, place);
    return { mode: "floo", placeId };
  });
}

function openStaff(player) {
  return open(player, async () => {
    if (!(await Views.mayManage(player))) refuse("place.notAllowed");
    return { mode: "staff" };
  });
}

function command(player, name, word) {
  if (word === "manage") return openStaff(player);
  const kind = COMMANDS.get(name);
  const placeId = Places.nearest(player, kind);
  if (placeId !== null) return openPlace(player, placeId);
  inform(player, Locale.text(`place.none.${kind}`), "warning");
  return undefined;
}

function welcome({ player, character }) {
  if (!isReady) return undefined;
  MapTravel.close(player);
  return Known.load(player, character.id);
}

function leave(player, character) {
  if (!player) return;
  Journeys.leave(player);
  close(player);
  if (character) Known.forget(character.id);
}

function disconnect(player) {
  if (!player) return;
  leave(player, Characters.active(player));
  Fights.forget(player.id);
  MapTravel.forget(player);
}

async function setUp() {
  await Tables.create();
  await Places.load();
  Places.setUp(safe(openPlace));
  Known.setUp();
  Setup.register({ remove: removePlace, open: openStaff });
  await Ledger.resume();
  isReady = true;
  for (const session of Characters.sessions()) if (session.character) safe(welcome)(session);
  const fireplaces = Places.fireplaces().length;
  console.info(`[${RESOURCE}] ${fireplaces} fireplaces and ${Places.all().length - fireplaces} carriage stops, a floo journey costs ${floo.price} galleons`);
  await Ledger.sweep();
}

Fights.setUp();

Events.onClient(`${RESOURCE}:do`, safe(serve));
Events.onClient(`${RESOURCE}:close`, safe((player) => windows.delete(player.id)));

Events.on(
  "chatCommand",
  safe((player, message, typed) => {
    const name = String(typed).toLowerCase();
    if (!COMMANDS.has(name)) return undefined;
    const words = String(message ?? "").trim().toLowerCase().split(/\s+/).filter(Boolean);
    return command(player, name, words[0]?.replace(/^\//, "") === name ? words[1] : words[0]);
  }),
);

Events.on("rw:character:ready", safe(welcome));
Events.on("rw:character:gone", safe(({ player, character }) => leave(player, character)));
Events.on("rw:session:gone", safe(({ player }) => leave(player, null)));
Events.on("playerDisconnected", safe(disconnect));
Events.on(
  "resourceStop",
  safe((name) => {
    if (name !== RESOURCE) return;
    Journeys.cleanUp();
    MapTravel.reopen();
  }),
);

Core.when(RESOURCE, SERVICES, setUp);
