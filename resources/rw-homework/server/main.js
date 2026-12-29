// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { RESOURCE } = require("./config.js");
const { Locale, Refusal, refuse, logError, run, safe, plays, send, inform } = require("./base.js");
const { results } = require("./results.js");
const Quiz = require("./quiz.js");
const Roster = require("./roster.js");
const Schedule = require("./schedule.js");
const Setup = require("./setup.js");
const Student = require("./student.js");
const Tables = require("./tables.js");
const Teacher = require("./teacher.js");
const Views = require("./views.js");
const Works = require("./works.js");

const Characters = Core.service("characters");
const Library = Core.service("library");

const COMMAND = "homework";
const SERVICES = ["characters", "db", "notify", "school", "library"];
const DATA_MAX = 20000;
const WINDOW_MS = 10000;
const SETTLE_MS = 20000;
const TICK_MS = 60000;
const ARRIVAL_MS = 12000;

const orders = Core.limiter({ amount: 20, windowMs: WINDOW_MS });
const drafts = Core.limiter({ amount: 12, windowMs: WINDOW_MS });
const openings = Core.limiter({ amount: 6, windowMs: WINDOW_MS });
const busy = new Set();
const viewers = new Map();
const reading = new Map();
const greeted = new Set();
const ACTIONS = new Map(Object.entries({ ...Student.ACTIONS, ...Teacher.ACTIONS, read: openChapter }));
let isReady = false;

function limitKey(player) {
  return String(player.accountId || player.id);
}

function readData(raw) {
  if (typeof raw !== "string" || raw.length > DATA_MAX) return {};
  try {
    const data = JSON.parse(raw);
    return data !== null && typeof data === "object" && !Array.isArray(data) ? data : {};
  } catch {
    return {};
  }
}

function explain(err) {
  if (err instanceof Refusal) return err.message;
  logError(err);
  return Locale.text("failed");
}

async function openPage(player, focus = null) {
  const character = Characters.active(player) ?? refuse("noCharacter");
  if (!isReady) refuse("notReady");
  await Roster.giveTo(player, character.id);
  const viewer = { player, character, look: null };
  const view = await Views.read(viewer, true);
  if (!plays(player, character.id)) return;
  viewers.set(player.id, viewer);
  send(player, "open", { locale: Locale.code, texts: Locale.table("page."), view, focus });
  await Works.markSeen(character.id);
}

async function openSafely(player) {
  try {
    await openPage(player);
  } catch (err) {
    inform(player, explain(err), "error");
  }
}

async function openChapter(viewer, order) {
  const { player, character } = viewer;
  const { task } = await Student.demandOpen(viewer, order.task);
  leave(player);
  reading.delete(player.id);
  if (await Library.open(player, task.book, task.chapter)) {
    reading.set(player.id, { characterId: character.id, task: task.id });
    return null;
  }
  await openPage(player, task.id);
  return refuse("noBook");
}

async function show(viewer, action, { look, ...answer }) {
  const { player, character } = viewer;
  const next = look === undefined ? viewer : { ...viewer, look };
  if (viewers.get(player.id) !== viewer) return;
  viewers.set(player.id, next);
  const view = await Views.read(next);
  if (plays(player, character.id) && viewers.get(player.id) === next) send(player, "state", { action, text: "", ...answer, view });
}

async function serve(player, raw) {
  const data = readData(raw);
  const viewer = viewers.get(player.id);
  const action = ACTIONS.get(data.action);
  if (!viewer || !action || !plays(player, viewer.character.id)) return;
  if (busy.has(player.id) || !orders.allow(limitKey(player))) {
    send(player, "refusal", { text: Locale.text("tooFast") });
    return;
  }
  busy.add(player.id);
  try {
    const answer = await action(viewer, data);
    if (answer) await show(viewer, data.action, answer);
  } catch (err) {
    send(player, "refusal", { text: explain(err) });
  } finally {
    busy.delete(player.id);
  }
}

function keepDraft(player, raw) {
  const viewer = viewers.get(player.id);
  if (!viewer || !plays(player, viewer.character.id) || !drafts.allow(limitKey(player))) return undefined;
  return Student.draft(viewer, readData(raw));
}

function leave(player) {
  if (player && viewers.delete(player.id)) send(player, "close");
}

function goneFrom({ player, character }) {
  if (!player) return;
  leave(player);
  reading.delete(player.id);
  if (!character) return;
  greeted.delete(character.id);
  Quiz.forget(character.id);
}

async function returnFromBook({ characterId, source }) {
  const player = source === "task" ? Characters.playerOf(characterId) : null;
  const before = player ? reading.get(player.id) : null;
  if (!before || before.characterId !== characterId) return;
  reading.delete(player.id);
  if (plays(player, characterId)) await openPage(player, before.task);
}

function greet(player, characterId) {
  if (!isReady || !plays(player, characterId)) return undefined;
  if (greeted.has(characterId)) return Roster.update(player, characterId);
  greeted.add(characterId);
  return Roster.welcome(player, characterId);
}

function arrive({ player, character }) {
  if (character) setTimeout(safe(() => greet(player, character.id)), ARRIVAL_MS);
}

async function setUp() {
  await Tables.create();
  isReady = true;
  Core.provide(RESOURCE, "homework", { results });
  Setup.register({ open: openSafely });
  for (const session of Characters.sessions()) arrive(session);
  setTimeout(() => {
    run(Schedule.tick);
    setInterval(safe(Schedule.tick), TICK_MS);
  }, SETTLE_MS);
  console.info(`[${RESOURCE}] Homework is ready, ${Library.books({ hasQuestions: true }).length} books carry questions`);
}

Events.onClient(`${RESOURCE}:do`, safe(serve));
Events.onClient(`${RESOURCE}:draft`, safe(keepDraft));
Events.onClient(`${RESOURCE}:close`, safe((player) => viewers.delete(player.id)));

Events.on(
  "chatCommand",
  safe((player, message, typed) => {
    if (String(typed).toLowerCase() !== COMMAND || !openings.allow(limitKey(player))) return undefined;
    return openSafely(player);
  }),
);

Events.on("rw:library:closed", safe(returnFromBook));
Events.on("rw:character:ready", safe(arrive));
Events.on("rw:character:gone", safe(goneFrom));
Events.on("rw:session:gone", safe(goneFrom));
Events.on("playerDisconnected", safe((player) => goneFrom({ player })));

Core.when(RESOURCE, SERVICES, setUp);
