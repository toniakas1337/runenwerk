// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const Characters = Core.service("characters");
const PvpService = Core.service("pvp");
const Config = require("./defaults.js");
const Place = require("./place.js");
const Wing = require("./wing.js");
const Downed = require("./downed.js");
const Help = require("./help.js");
const Setup = require("./setup.js");
const { report, safe } = require("./util.js");

const { RESOURCE } = Config;
const SERVICES = ["characters", "meta", "db", "notify", "spells", "world", "pvp"];
const RULE_PLACE = "place";
const PRIORITY_PLACE = 3000;
const RULE_PEACE = "castle-peace";
const PRIORITY_PEACE = 100;
const REQUEST = "rw-combat:request";
const KNEEL = "kneel";
const DEATH = "death";
const OPEN = { module: RESOURCE, reason: "free fighting outside the castle" };
const CLOSED = { module: RESOURCE, reason: "rw-combat is stopping" };

const inputs = Core.limiter({ amount: 4, windowMs: 3000 });
let isReady = false;
let wasOpen = false;

function welcome(player, character) {
  Place.enter(player, character);
  Downed.comeBack(player, character).catch(report);
}

function dismiss(player) {
  Help.forget(player);
  Downed.forget(player);
  Place.leave(player);
}

function disconnect(player) {
  if (!player) return;
  dismiss(player);
  Place.forget(player);
  inputs.forget(player.id);
}

async function setUp() {
  await Wing.load().catch(report);
  PvpService.registerRule({ id: RULE_PLACE, module: RESOURCE, priority: PRIORITY_PLACE, decide: Place.decide });
  PvpService.registerRule({ id: RULE_PEACE, module: RESOURCE, priority: PRIORITY_PEACE, decide: Place.deny });
  wasOpen = PvpService.isOpen() === true;
  PvpService.setOpen(true, OPEN);
  Place.setUp();
  Downed.setUp();
  Help.setUp();
  Setup.register();
  isReady = true;
  for (const { player, character } of Characters.sessions()) {
    if (character) welcome(player, character);
  }
  const rules = Pvp.getRules?.();
  if (rules && rules.defeat !== DEATH) {
    console.warn(`[${RESOURCE}] The combat rule of the server makes the beaten kneel instead of fall, so nobody becomes unconscious`);
  }
  const castle = Object.values(Config.castle).flat().join(", ");
  const wing = Wing.exists() ? "set" : `not set yet, until then ${Config.fallback}`;
  console.info(`[${RESOURCE}] Castle: ${castle}. Hospital wing: ${wing}. Unconsciousness ${Config.downedTime / 60000} minutes`);
}

const COMMANDS = new Map([
  ["revive", (player) => Help.help(player)],
  ["hospitalwing", Wing.manage],
]);
const REQUESTS = new Map([["revive", (player) => Help.help(player)]]);

Core.provide(RESOURCE, "downed", { is: Downed.is, isWeak: Downed.isWeak, knockOut: Downed.knockOut, revive: Downed.revive });

Events.on(
  "chatCommand",
  safe((player, message, command) => {
    const run = COMMANDS.get(String(command).toLowerCase());
    if (!run || !isReady || !inputs.allow(player.id)) return undefined;
    const words = String(message ?? "").trim().toLowerCase().split(/\s+/).slice(1);
    return run(player, words);
  }),
);

Events.onClient(
  REQUEST,
  safe((player, data) => {
    const run = typeof data?.action === "string" ? REQUESTS.get(data.action) : null;
    if (run && isReady && inputs.allow(player.id)) run(player);
  }),
);

Events.on(
  "pvpDefeat",
  safe((victim, winner, kind) => {
    if (!isReady || kind === KNEEL) return;
    Downed.noteWinner(victim, winner);
    Downed.fall(victim, false);
  }),
);

Events.on(
  "playerDied",
  safe((player) => {
    if (isReady) Downed.fall(player, true);
  }),
);

Events.on("playerDownedEnded", safe((player) => Downed.standUp(player)));
Events.on("playerLocationChanged", safe((player, now) => Place.note(player, now ?? null)));

Events.on(
  "rw:character:ready",
  safe(({ player, character }) => {
    if (isReady) welcome(player, character);
  }),
);
Events.on("rw:character:gone", safe(({ player }) => dismiss(player)));
Events.on("rw:session:gone", safe(({ player }) => disconnect(player)));
Events.on("playerDisconnect", safe(disconnect));
Events.on("playerDisconnected", safe(disconnect));

Core.when(RESOURCE, SERVICES, setUp);

Events.on(
  "resourceStop",
  safe((name) => {
    if (name !== RESOURCE) return;
    Help.cleanUp();
    Downed.cleanUp();
    if (isReady && !wasOpen && Core.has("pvp")) PvpService.setOpen(false, CLOSED);
  }),
);
