// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { RESOURCE, SECOND_MS, rating, tournament } = require("./config.js");
const { Locale, Refusal, logError, run, safe, isOnline, send, inform } = require("./base.js");
const { ACTIONS } = require("./actions.js");
const { inLine, start } = require("./queue.js");
const { onChange } = require("./signal.js");
const Clock = require("./clock.js");
const Duels = require("./duels.js");
const Sight = require("./sight.js");
const Tables = require("./tables.js");
const Tournament = require("./tournament.js");
const View = require("./view.js");

const Characters = Core.service("characters");

const COMMAND = "club";
const TICK_MS = 5 * SECOND_MS;
const WINDOW_MS = 10 * SECOND_MS;
const DATA_MAX = 2000;

const orders = Core.limiter({ amount: 20, windowMs: WINDOW_MS });
const openings = Core.limiter({ amount: 6, windowMs: WINDOW_MS });
const busy = new Set();
const viewers = new Map();
let isReady = false;

function limitKey(player) {
  return String(player.accountId || player.id);
}

function plays(player, character) {
  return isOnline(player) && Characters.isActive(player, character.id);
}

function isObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function readData(raw) {
  if (typeof raw !== "string") return isObject(raw) ? raw : {};
  if (raw.length > DATA_MAX) return {};
  try {
    const data = JSON.parse(raw);
    return isObject(data) ? data : {};
  } catch {
    return {};
  }
}

function explain(err) {
  if (err instanceof Refusal) return err.message;
  logError(err);
  return Locale.text("failed");
}

async function openPage(player) {
  const character = Characters.active(player);
  if (!character || !isReady) {
    inform(player, Locale.text(character ? "notReady" : "noCharacter"), "warning");
    return;
  }
  const view = await View.read(player, character, null);
  if (!plays(player, character)) return;
  viewers.set(player.id, { player, character, seasonId: null });
  send(player, "rw-club:open", { locale: Locale.code, texts: Locale.table("page."), view });
}

async function show(viewer, action, text) {
  const { player, character, seasonId } = viewer;
  const view = await View.read(player, character, seasonId);
  if (plays(player, character) && viewers.get(player.id) === viewer) send(player, "rw-club:view", { action, text, view });
}

async function perform(player, character, data) {
  const result = await ACTIONS.get(data.action)({ player, character }, data);
  const viewer = viewers.get(player.id);
  if (!viewer) return;
  const next = result.seasonId === undefined ? viewer : { ...viewer, seasonId: result.seasonId };
  viewers.set(player.id, next);
  await show(next, data.action, result.text ?? "");
}

async function serve(player, raw) {
  const data = readData(raw);
  const character = Characters.active(player);
  if (!character || !viewers.has(player.id) || !ACTIONS.has(data.action)) return;
  if (busy.has(player.id) || !orders.allow(limitKey(player))) {
    send(player, "rw-club:refusal", { text: Locale.text("tooFast") });
    return;
  }
  busy.add(player.id);
  try {
    await perform(player, character, data);
  } catch (err) {
    send(player, "rw-club:refusal", { text: explain(err) });
  } finally {
    busy.delete(player.id);
  }
}

function refresh() {
  for (const viewer of viewers.values()) run(() => show(viewer, "refresh", ""));
}

function leave(player) {
  if (player && viewers.delete(player.id)) send(player, "rw-club:close", {});
}

function duelEnded(result) {
  if (!isObject(result)) return;
  inLine(() => Duels.rate(result)).catch(logError);
  inLine(() => Tournament.duelEnded(result)).catch(logError);
}

async function setUp() {
  await Tables.create();
  await Clock.resume();
  start();
  isReady = true;
  onChange(refresh);
  Sight.register();
  setInterval(() => {
    inLine(Clock.tick).catch(logError);
  }, TICK_MS);
  console.info(
    `[${RESOURCE}] Ratings start at ${rating.start}, a pair counts ${rating.pairPerDay} times a day, tournaments for ${tournament.minPlayers} to ${tournament.maxPlayers} players`,
  );
}

Events.onClient("rw-club:do", safe(serve));
Events.onClient("rw-club:close", safe((player) => viewers.delete(player.id)));

Events.on(
  "chatCommand",
  safe(async (player, message, command) => {
    if (String(command).toLowerCase() !== COMMAND || !openings.allow(limitKey(player))) return;
    try {
      await openPage(player);
    } catch (err) {
      inform(player, explain(err), "error");
    }
  }),
);

Events.on("rw:duel:ended", safe(duelEnded));
Events.on("rw:house:changed", safe((change) => inLine(() => Duels.houseChanged(change))));
Events.on("rw:character:ready", safe(Clock.cameBack));
Events.on("rw:character:gone", safe(({ player }) => leave(player)));
Events.on("rw:session:gone", safe(({ player }) => leave(player)));
Events.on("playerDisconnected", safe(leave));

Core.when(RESOURCE, ["characters", "groups", "db", "notify"], setUp);
