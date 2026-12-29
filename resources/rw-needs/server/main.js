// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const Characters = Core.service("characters");
const Display = Core.service("display", ["offer"]);
const Config = require("./defaults.js");
const Values = require("./values.js");
const Food = require("./food.js");
const Tables = require("./tables.js");
const Meals = require("./meals.js");
const Window = require("./window.js");
const Setup = require("./setup.js");
const { report, safe, say } = require("./util.js");

const { RESOURCE } = Config;
const SERVICES = ["characters", "meta", "db", "notify", "world"];
const REQUEST = "rw-needs:request";
const CLOSE = "rw-needs:close";

const Locale = Core.locale(RESOURCE);
const inputs = Core.limiter({ amount: 6, windowMs: 3000 });
let isReady = false;
let timers = [];

function reply(player, { text, error, values }) {
  say(player, Locale.text(error ?? text, values));
}

function showList(player) {
  const tables = Tables.list();
  if (!tables.length) return say(player, Locale.text("staff.none"));
  for (const table of tables) say(player, `${table.name}: ${table.kind}, ${table.area}`);
}

async function manage(player, [given, first, ...rest]) {
  const word = given?.toLowerCase();
  if (!word) return Window.open(player, true);
  if (!(await Tables.canManage(player))) return say(player, Locale.text("staff.notAllowed"));
  if (word === "list") return showList(player);
  if (word === "set") return reply(player, await Tables.set(player, (first ?? "").toLowerCase(), rest.join(" ")));
  if (word === "remove" && first) return reply(player, await Tables.remove(player, [first, ...rest].join(" ")));
  return say(player, Locale.text("staff.usage"));
}

function readWords(message, command) {
  const words = String(message ?? "").trim().split(/\s+/).filter(Boolean);
  return words[0]?.replace(/^\//, "").toLowerCase() === command ? words.slice(1) : words;
}

function tick() {
  Values.drain(Config.tick);
  Meals.tick();
}

function dismiss(player) {
  if (!player) return;
  Window.forget(player);
  Values.unload(player);
  inputs.forget(player.id);
}

async function setUp() {
  await Tables.load();
  Tables.setUp(safe((player) => Window.open(player, false)));
  Food.setUp();
  Meals.setUp();
  Setup.register({ open: (player) => Window.open(player, true) });
  isReady = true;
  for (const { player, character } of Characters.sessions()) {
    if (character) Values.load(player, character).catch(report);
  }
  timers = [setInterval(safe(tick), Config.tick), setInterval(safe(Values.saveAll), Config.saveEvery)];
  const { hunger, thirst } = Config.drainPerHour;
  console.info(
    `[${RESOURCE}] Hunger sinks by ${hunger} and thirst by ${thirst} per hour. ` +
      `Tables: ${Tables.count(Tables.HALL)} in the Great Hall, ${Tables.count(Tables.INN)} at inns. Items: ${Food.menu().length}`,
  );
}

const COMMANDS = new Map([
  ["eat", (player) => Window.open(player, false)],
  ["table", manage],
]);

Core.provide(RESOURCE, "needs", { get: Values.get, feed: Values.feed });

Events.on(
  "chatCommand",
  safe((player, message, command) => {
    const name = String(command).toLowerCase();
    const run = COMMANDS.get(name);
    if (!run || !isReady || !inputs.allow(player.id)) return undefined;
    return run(player, readWords(message, name));
  }),
);

Events.onClient(
  REQUEST,
  safe((player, data) => {
    if (isReady && inputs.allow(player.id)) Window.request(player, data ?? {});
  }),
);
Events.onClient(CLOSE, safe((player) => Window.forget(player)));

Events.on(
  "rw:character:ready",
  safe(({ player, character }) => {
    if (isReady) return Values.load(player, character);
    return undefined;
  }),
);
Events.on(
  "rw:character:gone",
  safe(({ player }) => {
    Window.leave(player);
    Values.unload(player);
  }),
);
Events.on("rw:session:gone", safe(({ player }) => dismiss(player)));
Events.on("playerDisconnected", safe(dismiss));

Core.when(RESOURCE, SERVICES, setUp);
Core.when(RESOURCE, ["display"], () => Display.offer({ module: RESOURCE, name: Locale.text("page.table.inn.title"), goods: Food.menu }));

Events.on(
  "resourceStop",
  safe((name) => {
    if (name !== RESOURCE) return;
    for (const timer of timers) clearInterval(timer);
    Meals.cleanUp();
    Food.cleanUp();
    Tables.cleanUp();
    Values.cleanUp();
  }),
);
