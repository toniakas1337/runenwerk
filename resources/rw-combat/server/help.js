// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const Characters = Core.service("characters");
const Jobs = Core.service("jobs", ["onDuty"]);
const Inventory = Core.service("inventory", ["knows", "has", "take", "give"]);
const Config = require("./defaults.js");
const Downed = require("./downed.js");
const { report, safe, isConnected, send, show, inform, locate, distance } = require("./util.js");

const { RESOURCE } = Config;
const HELP = "rw-combat:help";
const OFF = { kind: "off" };
const LOOK_MS = 1000;
const WATCH_MS = 500;
const SLACK_CM = 150;
const NO_WORD = "";
const CONTEXT = { module: RESOURCE, reason: "revive" };
const REFUND = { module: RESOURCE, reason: "revive came too late" };

const Locale = Core.locale(RESOURCE);
const TITLE = Locale.text("help.title");
const TOO_FAR = Locale.text("help.tooFar");

const rescues = new Map();
const shown = new Map();

function holds(run) {
  try {
    return run() === true;
  } catch (err) {
    report(err);
    return false;
  }
}

function isHealer(player) {
  return Core.has("jobs") && holds(() => Jobs.onDuty(player, Config.healerJob));
}

function hasPotion(player) {
  return Core.has("inventory") && holds(() => Inventory.has(player, Config.potion));
}

function blocks(player) {
  if (isHealer(player) || hasPotion(player)) return "";
  if (!Core.has("inventory")) return Locale.text("help.healerOnly");
  return Locale.text("help.needsPotion", { potion: Config.potionName });
}

function placeOf(entry) {
  return locate(entry.player) ?? entry.place;
}

function findDowned(player) {
  const here = locate(player);
  const near = Downed.all()
    .filter((entry) => entry.player.id !== player.id && !entry.help)
    .map((entry) => ({ entry, away: distance(here, placeOf(entry)) }))
    .filter(({ away }) => away <= Config.radius)
    .sort((a, b) => a.away - b.away);
  return near[0]?.entry ?? null;
}

function release(playerId) {
  const rescue = rescues.get(playerId);
  if (!rescue) return null;
  clearTimeout(rescue.timer);
  clearInterval(rescue.watch);
  rescues.delete(playerId);
  shown.delete(playerId);
  if (Downed.of(rescue.victim)?.since === rescue.since) Downed.showHelp(rescue.victim, null);
  if (!isConnected(rescue.helper)) return rescue;
  rescue.helper.setCrouching?.(false);
  send(rescue.helper, HELP, OFF);
  return rescue;
}

function abort(playerId, text) {
  const rescue = release(playerId);
  if (rescue && text) inform(rescue.helper, TITLE, text, "warning");
}

function check(rescue) {
  if (!isConnected(rescue.helper) || !Characters.isActive(rescue.helper, rescue.character.id) || Downed.isDown(rescue.helper.id)) return NO_WORD;
  const entry = Downed.of(rescue.victim);
  if (entry?.since !== rescue.since) return Locale.text("help.gone", { name: rescue.name });
  if (distance(locate(rescue.helper), placeOf(entry)) > Config.radius + SLACK_CM) return TOO_FAR;
  return null;
}

function watch(playerId) {
  const rescue = rescues.get(playerId);
  const reason = rescue ? check(rescue) : null;
  if (reason !== null) abort(playerId, reason);
}

async function takePotion(player) {
  try {
    return (await Inventory.take(player, Config.potion, 1, CONTEXT)) === true;
  } catch (err) {
    report(err);
    return false;
  }
}

async function refund(rescue) {
  const who = `account ${rescue.helper.accountId}, character ${rescue.character.id}`;
  try {
    if (isConnected(rescue.helper) && (await Inventory.give(rescue.helper, Config.potion, 1, REFUND)) === true) return;
    console.error(`[${RESOURCE}] The potion ${Config.potionName} was lost without effect and could not be given back (${who})`);
  } catch (err) {
    report(err);
    console.error(`[${RESOURCE}] The potion ${Config.potionName} was lost without effect (${who})`);
  }
}

async function miss(playerId, rescue) {
  if (!rescue.asHealer) await refund(rescue);
  if (rescues.get(playerId) === rescue) abort(playerId, Locale.text("help.gone", { name: rescue.name }));
}

async function complete(playerId) {
  const rescue = rescues.get(playerId);
  if (!rescue) return;
  clearInterval(rescue.watch);
  const reason = check(rescue);
  if (reason !== null) return abort(playerId, reason);
  if (!rescue.asHealer && !(await takePotion(rescue.helper))) return abort(playerId, Locale.text("help.potionGone", { potion: Config.potionName }));
  const entry = Downed.of(rescue.victim);
  if (entry?.since !== rescue.since) return miss(playerId, rescue);
  if (rescues.get(playerId) === rescue) release(playerId);
  Downed.raise(rescue.victim, "helped", Config.healthAfterHelp, rescue.character.id);
  inform(rescue.helper, TITLE, Locale.text("help.done", { name: rescue.name }), "success");
  inform(entry.player, TITLE, Locale.text("help.received", { name: rescue.character.name }));
}

function begin(player, character, entry, asHealer) {
  const duration = Config.helpTime;
  rescues.set(player.id, {
    helper: player,
    character,
    victim: entry.player.id,
    since: entry.since,
    name: entry.character.name,
    asHealer,
    timer: setTimeout(safe(() => complete(player.id)), duration),
    watch: setInterval(safe(() => watch(player.id)), WATCH_MS),
  });
  shown.delete(player.id);
  Downed.showHelp(entry.player.id, { name: character.name, until: Date.now() + duration });
  player.setCrouching?.(true);
  show(player, HELP, { kind: "helping", name: entry.character.name, remaining: duration });
}

function help(player) {
  const character = Characters.active(player);
  if (!character || rescues.has(player.id) || Downed.isDown(player.id)) return;
  const entry = findDowned(player);
  if (!entry) return inform(player, TITLE, Locale.text("help.nobody"));
  const reason = blocks(player);
  if (reason) return inform(player, TITLE, reason, "warning");
  begin(player, character, entry, isHealer(player));
}

function findNear(downed) {
  const near = new Map();
  for (const entry of downed) {
    const there = placeOf(entry);
    for (const player of PlayerManager.getAll()) {
      if (near.has(player.id) || rescues.has(player.id) || Downed.isDown(player.id)) continue;
      if (distance(locate(player), there) <= Config.radius && Characters.active(player)) near.set(player.id, { player, entry });
    }
  }
  return near;
}

function hint(player, entry) {
  const reason = blocks(player);
  const mark = `${entry.character.id}:${reason}`;
  if (shown.get(player.id)?.mark === mark) return;
  shown.set(player.id, { player, mark });
  show(player, HELP, { kind: "near", name: entry.character.name, reason, key: Config.key });
}

function lookAround() {
  const downed = Downed.all().filter((entry) => !entry.help);
  if (!downed.length && !shown.size) return;
  const near = findNear(downed);
  for (const { player, entry } of near.values()) hint(player, entry);
  for (const [playerId, { player }] of [...shown]) {
    if (near.has(playerId)) continue;
    shown.delete(playerId);
    send(player, HELP, OFF);
  }
}

function forget(player) {
  if (!player) return;
  release(player.id);
  shown.delete(player.id);
}

function cleanUp() {
  for (const playerId of [...rescues.keys()]) release(playerId);
  for (const { player } of shown.values()) send(player, HELP, OFF);
  shown.clear();
}

function setUp() {
  setInterval(safe(lookAround), LOOK_MS);
  if (Core.has("inventory") && !holds(() => Inventory.knows(Config.potion))) {
    console.warn(`[${RESOURCE}] The game does not know the healing potion ${Config.potion}, so only a healer can help somebody up`);
  }
}

module.exports = { setUp, help, forget, cleanUp };
