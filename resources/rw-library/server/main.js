// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { RESOURCE, books, hasUnforgivables } = require("./config.js");
const { Locale, Refusal, report, safe, refuse, plays, send, inform } = require("./base.js");
const Books = require("./books.js");
const Catalogue = require("./catalogue.js");
const Learning = require("./learning.js");
const Lying = require("./lying.js");
const Offer = require("./offer.js");
const Reader = require("./reader.js");
const Reading = require("./reading.js");
const Setup = require("./setup.js");
const Shelves = require("./shelves.js");
const Stock = require("./stock.js");
const Tables = require("./tables.js");
const Trial = require("./trial.js");
const Views = require("./views.js");
const Windows = require("./windows.js");

const Characters = Core.service("characters");

const COMMAND = "library";
const SERVICES = ["characters", "db", "notify", "spells", "world"];
const DATA_MAX = 1000;
const SETTLE_IN_MS = 5000;

const orders = Core.limiter({ amount: 20, windowMs: 5000 });
const answers = Core.limiter({ amount: 10, windowMs: 5000 });
const openings = Core.limiter({ amount: 6, windowMs: 6000 });
const busy = new Set();
let isReady = false;

function limitKey(player) {
  return String(player.accountId || player.id);
}

function explain(err) {
  if (err instanceof Refusal) return err.message;
  report(err);
  return Locale.text("failed");
}

function readData(raw) {
  if (typeof raw === "string" && raw.length > DATA_MAX) return null;
  try {
    const data = typeof raw === "string" ? JSON.parse(raw) : raw;
    return data && typeof data === "object" ? data : null;
  } catch {
    return null;
  }
}

async function demandRight(player, what) {
  if (!(await Views.may(player, what))) refuse("notAllowed");
}

async function removeShelf(player, order) {
  const text = await Shelves.remove(player, order);
  Lying.forget(order.id);
  Windows.closeShelf(order.id, player);
  Reader.closeShelf(order.id, player);
  return text;
}

async function takeKnowledge(player, order) {
  const characterId = Number(order.characterId);
  const book = String(order.book ?? "");
  if (!Number.isInteger(characterId) || !(await Learning.take(characterId, book))) refuse("traces.nothing");
  console.info(`[${RESOURCE}] The book ${book} was taken from character ${characterId} by account ${player.accountId}`);
  return Locale.text("traces.taken", { title: Catalogue.titleOf(book) });
}

function staffAction(right, run) {
  return async (player, character, order) => {
    await demandRight(player, right);
    return run(player, order);
  };
}

function backToShelf(player, character, order, view) {
  Trial.leave(player);
  return { mode: "shelf", shelfId: view.shelfId };
}

const ACTIONS = {
  shelf: { read: Reading.read },
  book: { back: backToShelf, finish: Reading.finishPlain },
  sitting: { back: backToShelf },
  list: {},
  staff: {
    create: staffAction("shelves", Shelves.create),
    toggle: staffAction("shelves", Shelves.toggle),
    remove: staffAction("shelves", removeShelf),
    take: staffAction("traces", takeKnowledge),
  },
};

async function act(player, character, view, order) {
  const actions = ACTIONS[view.mode];
  if (!Object.hasOwn(actions, order.action)) return;
  if (view.shelfId && !Shelves.isAt(player, view.shelfId)) {
    Trial.leave(player);
    Windows.close(player);
    inform(player, Locale.text("shelves.left"), "warning");
    return;
  }
  const result = await actions[order.action](player, character, order, view);
  if (typeof result === "string") await Windows.refresh(player, result);
  else if (Windows.of(player) === view) await Windows.show(player, result);
  else Trial.leave(player);
}

async function serve(player, raw) {
  const order = readData(raw);
  const view = Windows.of(player);
  const character = Characters.active(player);
  if (!isReady || typeof order?.action !== "string" || !view || !character) {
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
    if (Windows.of(player)?.mode !== "sitting") Trial.leave(player);
    await Windows.refuse(player, explain(err)).catch((failure) => {
      Windows.close(player);
      inform(player, explain(failure), "error");
    });
  } finally {
    busy.delete(player.id);
    send(player, "settled");
  }
}

async function enter(player, run) {
  if (!openings.allow(limitKey(player)) || Trial.isRunning(player)) return;
  try {
    if (!Characters.active(player)) refuse("noCharacter");
    if (!isReady) refuse("notReady");
    await run();
  } catch (err) {
    inform(player, explain(err), "error");
  }
}

function open(player, choose) {
  return enter(player, async () => {
    const view = await choose();
    await Reader.close(player);
    await Windows.show(player, view);
  });
}

function visit(player, shelfId) {
  if (Stock.kindsAt(shelfId).length) return enter(player, () => Reader.openAtShelf(player, shelfId));
  return open(player, () => ({ mode: "shelf", shelfId }));
}

function openOwnBooks(player) {
  return Books.count() ? enter(player, () => Reader.openOwn(player)) : open(player, () => ({ mode: "list" }));
}

async function chooseStaff(player) {
  const [maySet, mayTrace] = await Promise.all([Views.may(player, "shelves"), Views.may(player, "traces")]);
  if (!maySet && !mayTrace) refuse("notAllowed");
  return { mode: "staff" };
}

function openStaff(player) {
  return open(player, () => chooseStaff(player));
}

function command(player, word) {
  if (word === "manage") return openStaff(player);
  const shelfId = word === "list" ? null : Shelves.nearest(player);
  return shelfId === null ? openOwnBooks(player) : visit(player, shelfId);
}

function answer(player, raw) {
  const data = readData(raw);
  const isSitting = data && Windows.of(player)?.mode === "sitting";
  return isSitting && answers.allow(limitKey(player)) ? Trial.answer(player, data) : undefined;
}

function close(player) {
  Windows.forget(player);
  Trial.leave(player);
}

function leave(player) {
  if (!player) return undefined;
  Trial.leave(player);
  Windows.close(player);
  return Reader.close(player);
}

function arrive(session) {
  setTimeout(safe(() => (isReady && plays(session.player, session.character.id) ? Learning.sync(session) : undefined)), SETTLE_IN_MS);
}

function showEnd(player, result) {
  if (Windows.of(player)?.mode === "sitting") send(player, "ended", result);
  else inform(player, result.text, result.outcome === "passed" ? "success" : "warning");
}

async function setUp() {
  await Tables.create();
  await Shelves.load();
  Books.load();
  Reading.setUp(showEnd);
  Shelves.setUp(safe(visit));
  Setup.register({ remove: removeShelf, open: openStaff });
  isReady = true;
  Offer.provide();
  for (const session of Characters.sessions()) if (session.character) arrive(session);
  console.info(`[${RESOURCE}] ${Shelves.all().length} shelves, ${Catalogue.offered().length} of ${books.length} books in use, ${Books.count()} long books, Unforgivable Curses ${hasUnforgivables ? "on" : "off"}`);
}

Events.onClient(`${RESOURCE}:do`, safe(serve));
Events.onClient(`${RESOURCE}:answer`, safe(answer));
Events.onClient(`${RESOURCE}:close`, safe(close));

Events.on(
  "chatCommand",
  safe((player, message, typed) => {
    if (String(typed).toLowerCase() !== COMMAND) return undefined;
    const words = String(message ?? "").trim().toLowerCase().split(/\s+/).filter(Boolean);
    return command(player, words[0]?.replace(/^\//, "") === COMMAND ? words[1] : words[0]);
  }),
);

Events.on("rw:character:ready", safe(arrive));
Events.on(
  "rw:character:gone",
  safe(async ({ player, character }) => {
    await leave(player);
    if (character) Reader.forget(character.id);
  }),
);
Events.on("rw:session:gone", safe(({ player }) => leave(player)));
Events.on("playerDisconnected", safe(leave));
Events.on("resourceStop", (name) => {
  if (!name || name === RESOURCE) Trial.stopAll();
});

Core.when(RESOURCE, SERVICES, setUp);
