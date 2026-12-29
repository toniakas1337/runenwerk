// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { RESOURCE, hours, tick } = require("./config.js");
const { Locale, logError, run, safe, send, inform } = require("./base.js");
const Bounds = require("./bounds.js");
const { Refusal, refuse, attempt, forget } = require("./catching.js");
const Clock = require("./clock.js");
const People = require("./people.js");
const Place = require("./place.js");
const Records = require("./records.js");
const Setup = require("./setup.js");
const Spots = require("./spots.js");
const View = require("./view.js");
const Watch = require("./watch.js");

const Characters = Core.service("characters");
const Permissions = Core.service("permissions", ["can"]);

const COMMAND = "curfew";
const MEASURE = "world";
const DATA_MAX = 200;
const SHORT_NIGHT_MS = 1800000;

const orders = Core.limiter({ amount: 8, windowMs: 10000 });
const readers = new Set();
const busy = new Set();
let isReady = false;

function isCatcher(player) {
  const character = Watch.night().isOn ? Characters.active(player) : null;
  return Boolean(character && People.role(player, People.get(character.id)));
}

function limitKey(player) {
  return String(player.accountId || player.id);
}

function demandCharacter(player) {
  const character = Characters.active(player);
  if (!character) refuse("noCharacter");
  return character;
}

async function open(player) {
  const character = demandCharacter(player);
  const person = await People.refresh(player, character);
  const view = await View.read(player, person);
  if (!Characters.isActive(player, character.id)) return;
  readers.add(player.id);
  send(player, "rw-curfew:open", { locale: Locale.code, texts: Locale.table("page."), view });
}

async function lookUp(player, data) {
  const character = demandCharacter(player);
  const person = await People.refresh(player, character);
  if (!People.role(player, person)) refuse("lookUp.forbidden");
  const other = Number.isInteger(data.characterId) ? Characters.playerOf(data.characterId) : null;
  const found = other ? Characters.active(other) : null;
  if (!found || found.id === character.id || !View.isBeside(player, other)) refuse("lookUp.gone");
  const sheet = await View.sheet(found);
  if (readers.has(player.id)) send(player, "rw-curfew:sheet", { sheet, nearby: View.nearby(player) });
}

async function measure(player) {
  if (!Core.has("permissions") || !(await Permissions.can(player, MEASURE))) refuse("measure.forbidden");
  const here = Place.locate(player);
  if (!here) refuse("measure.unknown");
  const spot = { area: here.area, x: Math.round(here.x), y: Math.round(here.y), z: Math.round(here.z), radiusM: 10 };
  console.info(`[${RESOURCE}] Measured region "${here.region}", spot ${JSON.stringify(spot)}`);
  const person = People.get(demandCharacter(player).id);
  const key = !here.isInCastle ? "measure.outside" : Place.isAllowed(here, person?.house) ? "measure.allowed" : "measure.closed";
  inform(player, Locale.text(key, { region: here.region || "?", x: spot.x, y: spot.y, z: spot.z }));
}

const ORDERS = new Map([
  ["", open],
  ["catch", attempt],
  ["here", measure],
]);

async function serve(player, task) {
  if (!isReady) {
    inform(player, Locale.text("notReady"), "warning");
    return;
  }
  if (busy.has(player.id) || !orders.allow(limitKey(player))) return;
  busy.add(player.id);
  try {
    await task();
  } catch (err) {
    if (!(err instanceof Refusal)) logError(err);
    inform(player, err instanceof Refusal ? err.message : Locale.text("failed"), "warning");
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

function welcome({ player, character }) {
  Bounds.arrive(character.id);
  Watch.forgetPlayer(player.id);
  return People.refresh(player, character);
}

function leave({ player, character }) {
  Watch.forgetPlayer(player.id);
  if (readers.delete(player.id)) send(player, "rw-curfew:close", {});
  if (!character) return;
  People.forget(character.id);
  Bounds.forget(character.id);
  Watch.forget(character.id);
  forget(character.id);
}

function refreshCharacter(characterId) {
  const player = Characters.playerOf(characterId);
  const character = player ? Characters.active(player) : null;
  return character ? People.refresh(player, character) : null;
}

async function setUp() {
  await Records.create();
  await Spots.load();
  Setup.register();
  Watch.setUp();
  await People.refreshAll();
  isReady = true;
  setInterval(safe(Watch.tick), tick);
  const length = Clock.nightLength();
  console.info(`[${RESOURCE}] Curfew from ${hours.start} to ${hours.end}, ${hours.clock} clock, ${Math.round(length / 6000) / 10} real minutes a night`);
  if (length < SHORT_NIGHT_MS) console.warn(`[${RESOURCE}] The nights are short at this speed of the world clock (${Clock.minutesPerSecond()} minutes per second)`);
}

Events.on(
  "chatCommand",
  safe((player, message, command) => {
    if (String(command).toLowerCase() !== COMMAND) return undefined;
    const word = String(message ?? "").trim().toLowerCase().split(/\s+/)[1] ?? "";
    const task = ORDERS.get(word) ?? open;
    return serve(player, () => task(player));
  }),
);

Events.onClient("rw-curfew:catch", safe((player) => serve(player, () => attempt(player))));
Events.onClient("rw-curfew:look", safe((player, raw) => {
  if (readers.has(player.id)) return serve(player, () => lookUp(player, readData(raw)));
  return undefined;
}));
Events.onClient("rw-curfew:close", safe((player) => readers.delete(player.id)));
Events.onClient("rw-curfew:ready", safe((player) => Watch.forgetPlayer(player.id)));

Events.on("rw:character:ready", safe(welcome));
Events.on("rw:character:gone", safe(leave));
Events.on("rw:session:gone", safe(leave));
Events.on("playerDisconnected", safe((player) => player && leave({ player })));
Events.on("rw:groups:changed", safe(({ scope, id }) => (scope === "character" ? refreshCharacter(id) : run(People.refreshAll))));
Events.on("rw:jobs:changed", safe(({ characterId }) => refreshCharacter(characterId)));
Events.on("rw:house:changed", safe(({ characterId }) => refreshCharacter(characterId)));
Events.on("rw:school:promoted", safe(({ characterId }) => refreshCharacter(characterId)));

Core.provide(RESOURCE, "curfew", {
  isOn: () => Watch.night().isOn,
  since: () => Watch.night().since,
  isCatcher,
});
Core.when(RESOURCE, ["characters", "groups", "db", "notify"], setUp);
