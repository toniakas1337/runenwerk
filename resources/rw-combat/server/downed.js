// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const Characters = Core.service("characters");
const Meta = Core.service("meta");
const Spells = Core.service("spells");
const Wing = require("./wing.js");
const Config = require("./defaults.js");
const { report, safe, isConnected, send, show, inform, announce, locate } = require("./util.js");

const { RESOURCE } = Config;
const META_KEY = "rw-combat:state";
const CONDITION = "rw-combat:condition";
const LOCK = "downed";
const DOWNED = "downed";
const WEAK = "weak";
const OFF = { kind: "off" };
const WINNER_MS = 10000;
const ANNOUNCE_MS = 1500;
const RETRY_MS = 10000;
const RETRY_LIMIT = 6;
const TEND_MS = 2000;
const FALLEN = { held: false };
const HELD = { held: true };

const Locale = Core.locale(RESOURCE);
const TITLE = Locale.text("wing.title");
const WOKEN = Locale.text(Config.weakTime > 0 ? "wing.wokenWeak" : "wing.woken");

const lying = new Map();
const byCharacter = new Map();
const winners = new Map();
const waking = new Map();
const weakened = new Map();
const returning = new Set();
let ticker = null;

function attempt(run) {
  try {
    run();
  } catch (err) {
    report(err);
  }
}

async function write(characterId, value) {
  try {
    if (value) await Meta.set(characterId, META_KEY, value);
    else await Meta.delete(characterId, META_KEY);
  } catch (err) {
    report(err);
  }
}

function measure(player, share) {
  const most = Number(player.maxHealth) || Number(Pvp.getVitals(player.id)?.max) || 0;
  return most > 0 ? Math.max(1, Math.round(most * share)) : "max";
}

function record(entry) {
  lying.set(entry.player.id, entry);
  byCharacter.set(entry.character.id, entry);
  return entry;
}

function showCondition(entry) {
  const { help } = entry;
  show(entry.player, CONDITION, {
    kind: DOWNED,
    remaining: Math.max(0, entry.until - Date.now()),
    duration: Config.downedTime,
    potion: Config.potionName,
    helper: help ? help.name : "",
    helpRemaining: help ? Math.max(0, help.until - Date.now()) : 0,
  });
}

function clearWaking(playerId) {
  clearTimeout(waking.get(playerId)?.timer);
  waking.delete(playerId);
}

function clearWeakness(playerId) {
  const entry = weakened.get(playerId);
  if (!entry) return;
  clearTimeout(entry.timer);
  weakened.delete(playerId);
  if (!isConnected(entry.player)) return;
  entry.player.setHealthRecovery?.(true);
  entry.player.setDamageGivenMultiplier?.(null);
  send(entry.player, CONDITION, OFF);
}

function recover(playerId, characterId) {
  const entry = weakened.get(playerId);
  if (entry?.character.id !== characterId) return;
  clearWeakness(playerId);
  write(characterId, null);
  inform(entry.player, TITLE, Locale.text("wing.recovered"), "success");
}

function drain(player) {
  player.setHealthRecovery?.(false);
  player.setDamageGivenMultiplier?.(Config.damageWhileWeak);
}

function weaken(player, character, until) {
  clearWeakness(player.id);
  player.setHealth?.(measure(player, Config.healthInHospitalWing));
  const remaining = until - Date.now();
  if (remaining <= 0) return;
  drain(player);
  weakened.set(player.id, { player, character, timer: setTimeout(safe(() => recover(player.id, character.id)), remaining) });
  show(player, CONDITION, { kind: WEAK, remaining, duration: Config.weakTime });
}

function clear(entry) {
  clearTimeout(entry.timer);
  lying.delete(entry.player.id);
  byCharacter.delete(entry.character.id);
  if (!isConnected(entry.player)) return;
  if (entry.held) entry.player.setRagdoll?.(false);
  attempt(() => Spells.unlock(entry.player, RESOURCE, LOCK));
  send(entry.player, CONDITION, OFF);
}

function hold(player) {
  if (!player.isRagdoll?.()) player.setRagdoll?.(true);
}

function endFromOutside(entry) {
  clear(entry);
  write(entry.character.id, null);
  announce("rw:combat:revived", { characterId: entry.character.id, via: "staff", helper: null });
  console.info(`[${RESOURCE}] Character ${entry.character.id} was revived from outside, the unconsciousness ends`);
}

function check(entry) {
  if (!entry || !isConnected(entry.player)) return;
  const isDead = entry.player.isDead?.() === true;
  if (entry.held) {
    if (!isDead) hold(entry.player);
    return;
  }
  if (isDead && !entry.dead) record({ ...entry, dead: true });
  if (!isDead && entry.dead) endFromOutside(entry);
}

function standUp(player) {
  const pending = waking.get(player?.id);
  if (!pending) return check(lying.get(player?.id));
  clearWaking(player.id);
  if (!isConnected(player) || !Characters.isActive(player, pending.character.id)) return;
  weaken(player, pending.character, pending.until);
  inform(player, TITLE, WOKEN);
  if (pending.travel) Wing.send(player).catch(report);
}

function giveUp(pending) {
  console.error(`[${RESOURCE}] Character ${pending.character.id} does not wake up, the game does not take the order. It now respawns on its own`);
  waking.set(pending.player.id, { ...pending, travel: true, timer: null });
  pending.player.setAutoRespawn?.(true);
}

function retry(playerId, characterId, tries) {
  const pending = waking.get(playerId);
  if (pending?.character.id !== characterId) return;
  if (!isConnected(pending.player)) return clearWaking(playerId);
  if (!pending.player.isDead?.()) return standUp(pending.player);
  if (tries > RETRY_LIMIT) return giveUp(pending);
  console.warn(`[${RESOURCE}] Character ${characterId} has not woken up, the game gets the order once more (${tries} of ${RETRY_LIMIT})`);
  const timer = setTimeout(safe(() => retry(playerId, characterId, tries + 1)), RETRY_MS);
  waking.set(playerId, { ...pending, travel: true, timer });
  pending.player.respawn?.();
}

async function wake(player, character) {
  const until = Date.now() + Config.weakTime;
  await write(character.id, Config.weakTime > 0 ? { kind: WEAK, until } : null);
  if (!isConnected(player) || !Characters.isActive(player, character.id) || lying.has(player.id)) return;
  announce("rw:combat:revived", { characterId: character.id, via: "hospital-wing", helper: null });
  console.info(`[${RESOURCE}] Character ${character.id} wakes up in the hospital wing`);
  if (!player.isDead?.()) {
    weaken(player, character, until);
    inform(player, TITLE, WOKEN);
    await Wing.send(player);
    return;
  }
  const travel = Boolean(Wing.wake(player, measure(player, Config.healthInHospitalWing)));
  const timer = setTimeout(safe(() => retry(player.id, character.id, 1)), RETRY_MS);
  waking.set(player.id, { player, character, until, travel, timer });
}

function runOut(playerId, characterId) {
  const entry = lying.get(playerId);
  if (entry?.character.id !== characterId) return undefined;
  clear(entry);
  return isConnected(entry.player) ? wake(entry.player, entry.character) : undefined;
}

function lay(player, character, until, { held }) {
  const entry = record({
    player,
    character,
    until,
    held,
    dead: !held && player.isDead?.() === true,
    since: Date.now(),
    place: locate(player),
    help: null,
    timer: setTimeout(safe(() => runOut(player.id, character.id)), Math.max(0, until - Date.now())),
  });
  attempt(() => Spells.lock(player, { module: RESOURCE, id: LOCK, reason: "unconscious" }));
  showCondition(entry);
  check(entry);
}

function announceDowned(playerId, characterId) {
  const found = winners.get(playerId);
  winners.delete(playerId);
  const isFresh = found && Date.now() - found.at <= WINNER_MS && found.attacker !== characterId;
  const attacker = isFresh ? found.attacker : null;
  announce("rw:combat:downed", { victim: characterId, attacker });
  console.info(`[${RESOURCE}] Character ${characterId} lies unconscious${attacker ? `, beaten by character ${attacker}` : ""}`);
}

function noteWinner(victim, attacker) {
  const character = isConnected(attacker) ? Characters.active(attacker) : null;
  if (victim && character) winners.set(victim.id, { attacker: character.id, at: Date.now() });
}

function die(entry) {
  if (entry.held || !entry.dead) record({ ...entry, held: false, dead: true });
}

function collapse(player, character, how) {
  const until = Date.now() + Config.downedTime;
  player.setAutoRespawn?.(false);
  clearWaking(player.id);
  clearWeakness(player.id);
  lay(player, character, until, how);
  write(character.id, { kind: DOWNED, until });
}

function fall(player, isDead) {
  const character = isConnected(player) ? Characters.active(player) : null;
  if (!character) return;
  const old = lying.get(player.id);
  if (old) return isDead ? die(old) : undefined;
  collapse(player, character, FALLEN);
  if (isDead) die(lying.get(player.id));
  setTimeout(safe(() => announceDowned(player.id, character.id)), ANNOUNCE_MS);
}

function knockOut(player, context) {
  const character = isConnected(player) ? Characters.active(player) : null;
  if (!character || lying.has(player.id) || player.isDead?.()) return false;
  console.info(`[${RESOURCE}] Character ${character.id} is knocked out on behalf of ${context?.module ?? "unknown"}: ${context?.reason ?? "no reason"}`);
  winners.delete(player.id);
  collapse(player, character, HELD);
  announceDowned(player.id, character.id);
  return true;
}

function raise(playerId, via, share, helper = null) {
  const entry = lying.get(playerId);
  if (!entry) return false;
  const { player, character } = entry;
  clear(entry);
  write(character.id, null);
  const health = share ? measure(player, share) : "max";
  if (isConnected(player) && !player.revive?.({ health }) && !player.isDead?.()) player.setHealth?.(health);
  announce("rw:combat:revived", { characterId: character.id, via, helper });
  console.info(`[${RESOURCE}] Character ${character.id} is back on their feet (${via})`);
  return true;
}

function resume(player, character, until) {
  if (!(until > Date.now())) return wake(player, character);
  lay(player, character, until, HELD);
  console.info(`[${RESOURCE}] Character ${character.id} is back and still lies unconscious`);
  return undefined;
}

async function comeBack(player, character) {
  const id = player.id;
  const mark = `${id}:${character.id}`;
  player.setAutoRespawn?.(false);
  if (lying.has(id) || waking.has(id) || weakened.has(id) || returning.has(mark)) return;
  returning.add(mark);
  try {
    const state = await Meta.get(character.id, META_KEY);
    if (!isConnected(player) || !Characters.isActive(player, character.id) || lying.has(id)) return;
    if (state?.kind === DOWNED) await resume(player, character, Number(state.until));
    if (state?.kind !== WEAK) return;
    if (Number(state.until) > Date.now()) weaken(player, character, Number(state.until));
    else await write(character.id, null);
  } finally {
    returning.delete(mark);
  }
}

function forget(player) {
  if (!player) return;
  winners.delete(player.id);
  const entry = lying.get(player.id);
  if (entry) clear(entry);
  clearWaking(player.id);
  clearWeakness(player.id);
  if (!isConnected(player)) return;
  if (player.isDead?.()) player.revive?.();
  player.setAutoRespawn?.(null);
}

function tend() {
  for (const entry of [...lying.values()]) check(entry);
  for (const { player } of weakened.values()) {
    if (isConnected(player)) drain(player);
  }
}

function setUp() {
  ticker = setInterval(safe(tend), TEND_MS);
}

function cleanUp() {
  clearInterval(ticker);
  for (const entry of [...lying.values()]) clear(entry);
  for (const playerId of [...waking.keys()]) clearWaking(playerId);
  for (const playerId of [...weakened.keys()]) clearWeakness(playerId);
  for (const player of PlayerManager.getAll()) player.setAutoRespawn?.(null);
}

function showHelp(playerId, help) {
  const entry = lying.get(playerId);
  if (entry) showCondition(record({ ...entry, help }));
}

function revive(player, context) {
  const entry = player ? lying.get(player.id) : null;
  if (!entry) return false;
  console.info(`[${RESOURCE}] Character ${entry.character.id} is revived on behalf of ${context?.module ?? "unknown"}: ${context?.reason ?? "no reason"}`);
  return raise(player.id, "staff", 0);
}

module.exports = {
  is: (characterId) => byCharacter.has(Number(characterId)),
  isWeak: (characterId) => [...weakened.values()].some(({ character }) => character.id === Number(characterId)),
  isDown: (playerId) => lying.has(playerId),
  of: (playerId) => lying.get(playerId) ?? null,
  all: () => [...lying.values()],
  setUp,
  fall,
  noteWinner,
  raise,
  standUp,
  comeBack,
  forget,
  cleanUp,
  showHelp,
  knockOut,
  revive,
};
