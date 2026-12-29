// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { RESOURCE, SECOND_MS } = require("./config.js");
const { Locale, Refusal, refuse, logError, run, safe, send, inform } = require("./base.js");
const Catching = require("./catching.js");
const Detention = require("./detention.js");
const Fairness = require("./fairness.js");
const Goods = require("./goods.js");
const People = require("./people.js");
const Pranks = require("./pranks.js");
const Records = require("./records.js");
const RedHanded = require("./redhanded.js");
const Setup = require("./setup.js");
const Show = require("./show.js");
const Spots = require("./spots.js");
const Traps = require("./traps.js");
const Victims = require("./victims.js");
const Window = require("./window.js");

const Characters = Core.service("characters");
const Display = Core.service("display", ["offer"]);

const COMMAND = "pranks";
const DATA_MAX = 200;
const WATCH_MS = 2 * SECOND_MS;
const SWEEP_MS = 300 * SECOND_MS;

const orders = Core.limiter({ amount: 10, windowMs: 10000 });
const busy = new Set();
let timers = [];
let isReady = false;

const COMMANDS = new Map([
  ["", Window.openBook],
  ["catch", Catching.grab],
  ["manage", Window.openStaff],
]);

function limitKey(player) {
  return String(player.accountId || player.id);
}

function reject(player, err) {
  if (!(err instanceof Refusal)) logError(err);
  const text = err instanceof Refusal ? err.message : Locale.text("failed");
  if (Window.isOpen(player)) send(player, "rw-pranks:refused", { text });
  else inform(player, text, "warning");
}

async function serve(player, task) {
  if (!isReady) {
    inform(player, Locale.text("notReady"), "warning");
    return;
  }
  if (busy.has(player.id)) return;
  busy.add(player.id);
  try {
    if (!orders.allow(limitKey(player))) refuse("tooFast");
    await task();
  } catch (err) {
    reject(player, err);
  } finally {
    busy.delete(player.id);
  }
}

function readData(raw) {
  if (typeof raw !== "string" || raw.length > DATA_MAX) return {};
  try {
    return Object(JSON.parse(raw));
  } catch {
    return {};
  }
}

async function useItem(player, id) {
  if (!isReady) refuse("notReady");
  try {
    await Pranks.use(player, id);
  } catch (err) {
    if (err instanceof Refusal) throw err;
    logError(err);
    refuse("failed");
  }
}

async function welcome({ player, character }) {
  await People.refresh(player, character);
  if (isReady && Characters.isActive(player, character.id)) Detention.remind(player, character);
}

function leave({ player, character }) {
  Window.shut(player);
  Victims.lift(player.id);
  Catching.forgetPlayer(player.id);
  send(player, "rw-pranks:rights", { canCatch: false });
  if (!character) return undefined;
  Traps.clearOf(character.id);
  People.forget(character.id);
  Catching.forget(character.id);
  return RedHanded.leave(character.id);
}

function refreshCharacter(characterId) {
  const player = Characters.playerOf(characterId);
  const character = player ? Characters.active(player) : null;
  return character ? People.refresh(player, character) : null;
}

function noteFight(playerId) {
  Fairness.noteFight(playerId);
  Victims.lift(playerId);
}

function changeGroups({ scope, id }) {
  if (scope !== "character") return People.refreshAll();
  const player = Characters.playerOf(id);
  if (player) Victims.lift(player.id);
  return refreshCharacter(id);
}

async function setUp() {
  await Records.create();
  await Fairness.load();
  await Spots.load((player, kind) => run(() => serve(player, () => Window.openSpot(player, kind))));
  await Detention.load();
  Setup.register({ open: (player) => serve(player, () => Window.openStaff(player)) });
  Goods.setUp(useItem);
  await People.refreshAll();
  isReady = true;
  timers = [setInterval(safe(Catching.watch), WATCH_MS), setInterval(safe(Fairness.sweep), SWEEP_MS)];
  console.info(`[${RESOURCE}] ${Goods.amount()} pranks, joke shop ${Spots.has(Spots.SHOP) ? "set" : "not set"}, detention ${Spots.has(Spots.DETENTION) ? "set" : "not set"}`);
}

Events.on(
  "chatCommand",
  safe((player, message, command) => {
    if (String(command).toLowerCase() !== COMMAND) return undefined;
    const word = String(message ?? "").trim().toLowerCase().split(/\s+/)[1] ?? "";
    const task = COMMANDS.get(word) ?? Window.openBook;
    return serve(player, () => task(player));
  }),
);

Events.onClient("rw-pranks:catch", safe((player) => serve(player, () => Catching.grab(player))));
Events.onClient("rw-pranks:do", safe((player, raw) => serve(player, () => Window.order(player, readData(raw)))));
Events.onClient("rw-pranks:close", safe((player) => Window.leave(player)));
Events.onClient("rw-pranks:ready", safe((player) => Catching.forgetPlayer(player.id)));

Events.on("zoneEntered", safe((zone, entity) => (isReady && entity && Traps.get(zone.key) ? Pranks.spring(zone.key, entity) : undefined)));
Events.on("playerDamaged", safe((player) => player && noteFight(player.id)));
Events.on("pvpHit", safe((casterId, victimId) => [casterId, victimId].forEach(noteFight)));

Events.on("rw:character:ready", safe(welcome));
Events.on("rw:character:gone", safe(leave));
Events.on("rw:session:gone", safe(leave));
Events.on("rw:combat:downed", safe(({ victim }) => {
  const player = Characters.playerOf(victim);
  if (player) Victims.lift(player.id);
}));
Events.on("playerDisconnected", safe((player) => player && leave({ player })));
Events.on("rw:groups:changed", safe(changeGroups));
Events.on("rw:jobs:changed", safe(({ characterId }) => refreshCharacter(characterId)));
Events.on("rw:house:changed", safe(({ characterId }) => refreshCharacter(characterId)));

Core.when(RESOURCE, ["characters", "groups", "db", "notify", "world"], setUp);
Core.when(RESOURCE, ["display"], () => Display.offer({ module: RESOURCE, name: Locale.text("page.headings.shop"), goods: Goods.names }));

Events.on("resourceStop", (name) => {
  if (name !== RESOURCE) return;
  timers.forEach((timer) => clearInterval(timer));
  for (const part of [Traps, Victims, Show, Goods, Spots]) part.cleanUp();
});
