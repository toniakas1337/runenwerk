// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { RESOURCE, SECOND_MS, members } = require("./config.js");
const { Locale, Refusal, logError, run, safe, isOnline, send, inform } = require("./base.js");
const { ACTIONS } = require("./actions.js");
const { inLine, start } = require("./queue.js");
const { onChange } = require("./signal.js");
const Counting = require("./counting.js");
const Heard = require("./heard.js");
const Herald = require("./herald.js");
const Members = require("./members.js");
const Tables = require("./tables.js");
const Tasks = require("./tasks.js");
const View = require("./view.js");
const Weeks = require("./weeks.js");

const Characters = Core.service("characters");

const COMMAND = "housetask";
const SETTLE_MS = 45 * SECOND_MS;
const TICK_MS = 15 * SECOND_MS;
const WINDOW_MS = 10 * SECOND_MS;
const DATA_MAX = 2000;

const orders = Core.limiter({ amount: 10, windowMs: WINDOW_MS });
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
  const view = await View.read(player, character);
  if (!plays(player, character)) return;
  viewers.set(player.id, { player, character });
  send(player, "rw-housetasks:open", { locale: Locale.code, texts: Locale.table("page."), view });
}

async function show(viewer, action, text) {
  const { player, character } = viewer;
  const view = await View.read(player, character);
  if (plays(player, character) && viewers.get(player.id) === viewer) send(player, "rw-housetasks:view", { action, text, view });
}

async function serve(player, raw) {
  const data = readData(raw);
  const viewer = viewers.get(player.id);
  if (!viewer || !plays(player, viewer.character) || !ACTIONS.has(data.action)) return;
  if (busy.has(player.id) || !orders.allow(limitKey(player))) {
    send(player, "rw-housetasks:refusal", { text: Locale.text("tooFast") });
    return;
  }
  busy.add(player.id);
  try {
    const text = await ACTIONS.get(data.action)(viewer, data);
    await show(viewer, data.action, text);
  } catch (err) {
    send(player, "rw-housetasks:refusal", { text: explain(err) });
  } finally {
    busy.delete(player.id);
  }
}

function refresh() {
  for (const viewer of viewers.values()) run(() => show(viewer, "refresh", ""));
}

function leave(player) {
  if (player && viewers.delete(player.id)) send(player, "rw-housetasks:close", {});
}

async function welcome({ player, character }) {
  if (!character) return;
  await Members.refresh(character.id);
  if (plays(player, character)) await Herald.tell(player, character.id, Weeks.news());
}

function moved({ characterId }) {
  return Number.isInteger(characterId) ? inLine(() => Members.refresh(characterId)) : null;
}

function regrouped({ scope, id, group }) {
  return scope === "character" && members.exemptGroups.includes(group) ? moved({ characterId: id }) : null;
}

async function setUp() {
  await Tables.create();
  await Heard.load();
  await Weeks.load();
  isReady = true;
  onChange(refresh);
  for (const session of Characters.sessions()) inLine(() => welcome(session)).catch(logError);
  const tick = () => inLine(Weeks.tick).catch(logError);
  setTimeout(() => {
    start();
    tick();
    setInterval(tick, TICK_MS);
  }, SETTLE_MS);
  console.info(`[${RESOURCE}] ${Tasks.count} tasks, ${Weeks.running() ? `week ${Weeks.running().id} goes on` : "no week is running yet"}`);
}

Events.onClient("rw-housetasks:do", safe(serve));
Events.onClient("rw-housetasks:close", safe((player) => viewers.delete(player.id)));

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

Counting.listen(safe);
Events.on("rw:character:ready", safe((session) => inLine(() => welcome(session))));
Events.on("rw:house:changed", safe(moved));
Events.on("rw:groups:changed", safe(regrouped));
Events.on("rw:character:gone", safe(({ player }) => leave(player)));
Events.on("rw:session:gone", safe(({ player }) => leave(player)));
Events.on("playerDisconnected", safe(leave));

Core.when(RESOURCE, ["characters", "db", "notify", "house"], setUp);
