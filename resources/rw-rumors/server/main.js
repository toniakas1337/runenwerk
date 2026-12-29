// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { RESOURCE } = require("./config.js");
const { Locale, report, safe, refuse, explain, send, inform } = require("./base.js");
const Actions = require("./actions.js");
const Boards = require("./boards.js");
const Ears = require("./ears.js");
const Echoes = require("./echoes.js");
const Lying = require("./lying.js");
const Memory = require("./memory.js");
const Messages = require("./messages.js");
const Notes = require("./notes.js");
const Reports = require("./reports.js");
const Review = require("./review.js");
const Setup = require("./setup.js");
const Suspensions = require("./suspensions.js");
const Tables = require("./tables.js");
const Upkeep = require("./upkeep.js");
const Windows = require("./windows.js");

const Characters = Core.service("characters");

const COMMAND = "rumors";
const SERVICES = ["characters", "db", "notify", "world"];
const DATA_MAX = 6000;

const orders = Core.limiter({ amount: 12, windowMs: 5000 });
const openings = Core.limiter({ amount: 6, windowMs: 6000 });
const busy = new Set();
const greeted = new Set();
let isReady = false;

function limitKey(player) {
  return String(player.accountId || player.id);
}

function readOrder(raw) {
  if (typeof raw === "string" && raw.length > DATA_MAX) return null;
  try {
    const order = typeof raw === "string" ? JSON.parse(raw) : raw;
    return order && typeof order === "object" && typeof order.action === "string" ? order : null;
  } catch {
    return null;
  }
}

async function act(player, who, view, order) {
  const actions = Actions[view.mode];
  if (!Object.hasOwn(actions, order.action)) return;
  if (view.boardId && !Boards.isAt(player, view.boardId)) {
    Windows.close(player);
    inform(player, Locale.text("boards.left"), "warning");
    return;
  }
  const result = await actions[order.action](player, who, order, view);
  await Windows.refresh(player, who, typeof result === "string" ? { text: result } : result);
}

async function serve(player, raw) {
  const order = readOrder(raw);
  const view = Windows.of(player);
  const who = Windows.whoIs(player);
  if (!isReady || !order || !view || !who) {
    if (!view) send(player, "close");
    return;
  }
  if (busy.has(player.id) || !orders.allow(limitKey(player))) {
    send(player, "settled", { text: Locale.text("tooFast") });
    return;
  }
  busy.add(player.id);
  try {
    await act(player, who, view, order);
  } catch (err) {
    const error = explain(err);
    await Windows.refresh(player, who, { error }).catch(() => {
      Windows.close(player);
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
    const who = Windows.whoIs(player) ?? refuse("noCharacter");
    if (!isReady || !Memory.of(who.id)) refuse("notReady");
    await Windows.show(player, who, await choose(who));
  } catch (err) {
    inform(player, explain(err), "warning");
  }
}

function openDesk(player) {
  return open(player, () => ({ mode: "desk" }));
}

function openBoard(player, boardId) {
  return open(player, () => (Boards.isAt(player, boardId) ? { mode: "board", boardId } : refuse("boards.left")));
}

function openNote(player, textId) {
  return open(player, () => ({ mode: "found", textId }));
}

function openStaff(player) {
  return open(player, async () => {
    const rights = await Review.rights(player);
    if (!rights.canRead && !rights.canBuild) refuse("staff.notAllowed");
    return { mode: "staff" };
  });
}

function command(player, word) {
  if (word === "manage") return openStaff(player);
  if (word !== "board") return openDesk(player);
  const boardId = Boards.nearest(player);
  return boardId ? openBoard(player, boardId) : inform(player, Locale.text("boards.none"), "warning");
}

async function arrive({ player, character }) {
  if (!isReady || !character) return;
  await Memory.load(character.id);
  if (greeted.has(character.id)) return;
  greeted.add(character.id);
  const unread = await Notes.countUnread(character.id);
  if (unread) inform(player, Locale.plural("notes.waiting", unread));
  const who = Windows.whoIs(player);
  if (!who) return;
  await Messages.deliver(player, who.account);
  await Reports.greetStaff(player, who.account);
}

function leave(player, character) {
  if (player) Windows.close(player);
  if (!character) return;
  Memory.unload(character.id);
  Ears.forget(character.id);
  greeted.delete(character.id);
}

async function setUp() {
  await Tables.create();
  Core.provide(RESOURCE, "rumors", { suspension: Suspensions.of });
  await Upkeep.setUp();
  await Boards.setUp(safe(openBoard));
  await Lying.setUp(safe(openNote));
  await Echoes.setUp();
  Setup.register({ open: openStaff });
  isReady = true;
  for (const session of Characters.sessions()) arrive(session).catch(report);
  Ears.setUp((player) => Windows.touch((view, reader) => view.mode === "desk" && reader.id === player.id));
  console.info(`[${RESOURCE}] ${Boards.all().length} notice boards, ${Lying.count()} notes lying about, gossip in ${Echoes.live().length} places`);
}

function shutDown() {
  if (!isReady) return;
  isReady = false;
  Ears.stop();
  Lying.cleanUp();
  Boards.cleanUp();
}

Events.onClient(`${RESOURCE}:do`, safe(serve));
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
Events.on("rw:character:gone", safe(({ player, character }) => leave(player, character)));
Events.on("rw:session:gone", safe(({ player }) => leave(player, null)));
Events.on("playerDisconnected", safe((player) => leave(player, player ? Characters.active(player) : null)));
Events.on("resourceStop", safe((name) => (!name || name === RESOURCE ? shutDown() : undefined)));

Core.when(RESOURCE, SERVICES, setUp);
