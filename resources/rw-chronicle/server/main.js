// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { RESOURCE, notes, routine } = require("./config.js");
const { Locale, logError, run, safe, isOnline, send, inform } = require("./base.js");
const { Refusal, ACTIONS } = require("./actions.js");
const Entries = require("./entries.js");
const Milestones = require("./milestones.js");
const Moments = require("./moments.js");
const Queue = require("./queue.js");
const Tables = require("./tables.js");
const View = require("./view.js");

const Characters = Core.service("characters");

const COMMAND = "chronicle";
const WINDOW_MS = 10000;
const DATA_MAX = 4000;

const orders = Core.limiter({ amount: 20, windowMs: WINDOW_MS });
const openings = Core.limiter({ amount: 6, windowMs: WINDOW_MS });
const busy = new Set();
const readings = new Map();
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

async function open(player) {
  const character = Characters.active(player);
  if (!character || !isReady) {
    inform(player, Locale.text(character ? "notReady" : "noCharacter"), "warning");
    return;
  }
  const view = await View.read(player, character, character);
  if (!plays(player, character)) return;
  readings.set(player.id, { owner: character, schoolYear: view.chapter });
  send(player, "rw-chronicle:open", { locale: Locale.code, texts: Locale.table("page."), view });
}

async function perform(player, character, data) {
  const reading = readings.get(player.id);
  const result = await ACTIONS.get(data.action)({ player, character, owner: reading.owner }, data);
  const next = { ...reading, ...result };
  const wanted = next.owner.id === reading.owner.id ? next.schoolYear : undefined;
  const view = await View.read(player, character, next.owner, wanted);
  if (!plays(player, character) || !readings.has(player.id)) return;
  readings.set(player.id, { owner: next.owner, schoolYear: view.chapter });
  send(player, "rw-chronicle:view", { action: data.action, text: result.text ?? "", view });
}

async function serve(player, raw) {
  const data = readData(raw);
  const character = Characters.active(player);
  if (!character || !readings.has(player.id) || !ACTIONS.has(data.action)) return;
  if (busy.has(player.id) || !orders.allow(limitKey(player))) {
    send(player, "rw-chronicle:refusal", { text: Locale.text("tooFast") });
    return;
  }
  busy.add(player.id);
  try {
    await perform(player, character, data);
  } catch (err) {
    send(player, "rw-chronicle:refusal", { text: explain(err) });
  } finally {
    busy.delete(player.id);
  }
}

function leave(player) {
  if (player && readings.delete(player.id)) send(player, "rw-chronicle:close", {});
}

async function openSafely(player) {
  if (!openings.allow(limitKey(player))) return;
  try {
    await open(player);
  } catch (err) {
    inform(player, explain(err), "error");
  }
}

async function setUp() {
  await Tables.create();
  Core.provide(RESOURCE, "chronicle", { add: Entries.add, list: Entries.list, milestones: Milestones.read });
  Core.registerWindow(RESOURCE, { id: "journal", order: 220, name: Locale.text("window.name"), about: Locale.text("window.about"), open: openSafely });
  isReady = true;
  Queue.start();
  for (const session of Characters.sessions()) if (session.character) Moments.arrived(session);
  setInterval(safe(Entries.sweep), routine.sweepEvery);
  run(Entries.sweep);
  console.info(
    `[${RESOURCE}] ${notes.perDay} own lines a day, routine entries stay ${routine.keepDays} days, the newest ${routine.keepNewest} of a kind for good`,
  );
}

Events.onClient("rw-chronicle:do", safe(serve));
Events.onClient("rw-chronicle:close", safe((player) => readings.delete(player.id)));

Events.on(
  "chatCommand",
  safe((player, message, command) => (String(command).toLowerCase() === COMMAND ? openSafely(player) : undefined)),
);

Events.on("rw:character:gone", safe(({ player }) => leave(player)));
Events.on("rw:session:gone", safe(({ player }) => leave(player)));
Events.on("playerDisconnected", safe(leave));

Moments.listen();
Core.when(RESOURCE, ["characters", "db", "notify"], setUp);
