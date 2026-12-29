// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { company: settings, shops } = require("./config.js");
const { report, isConnected, send, locate, distance } = require("./base.js");
const Care = require("./care.js");
const Errands = require("./errands.js");
const Kinds = require("./kinds.js");
const Pets = require("./pets.js");

const Characters = Core.service("characters");
const Downed = Core.service("downed", ["is"]);
const School = Core.service("school", ["inClass"]);

const BESIDE = 130;
const RETRY_MS = 60000;
const DUELIST = "duelist";
const HOME = "home";
const PERCH = "perch";
const BEAST = "beast";

const shown = new Map();
const states = new Map();
const pauses = new Map();
const duelists = new Set();
const flyers = new Set();
const trials = new Map();
let onChange = () => {};
let lastTick = Date.now();

function reasonToHide(player, pet) {
  const id = pet.characterId;
  if (!pet.isOut) return HOME;
  if (Errands.isAway(id)) return "post";
  if (Care.isStarving(pet)) return "starving";
  if (player.isDead?.() || (Core.has("downed") && Downed.is(id))) return "downed";
  if (settings.hideInDuel && duelists.has(id)) return "duel";
  if (settings.hideInClass && Core.has("school") && School.inClass(id)) return "class";
  if (player.isVisible?.() === false || player.getAnimalForm?.()) return "hidden";
  if (pet.place === Kinds.FOLLOW && (flyers.has(player.id) || player.beastSeat?.())) return "flying";
  return "";
}

function isOwnPerch(player, record) {
  const perch = player.getPerch();
  return perch?.species === record.species && perch.color === record.look;
}

function hide(characterId) {
  const record = shown.get(characterId);
  if (!record) return;
  shown.delete(characterId);
  try {
    if (record.type === BEAST) {
      record.beast.destroy();
      send(record.player, "walking", { isWalking: false });
    } else if (isConnected(record.player) && isOwnPerch(record.player, record)) record.player.setPerch(null);
  } catch (err) {
    report(err);
  }
}

function wear(player, options) {
  player.setPerch(options);
  return { species: options.species, look: player.getPerch()?.color ?? options.color };
}

function putOnShoulder(player, pet) {
  if (player.getPerch()) return;
  shown.set(pet.characterId, { type: PERCH, player, petId: pet.id, ...wear(player, Kinds.perchOf(pet)) });
}

function letWalk(player, pet) {
  const here = locate(player);
  if (!here) return;
  const { species, options } = Kinds.beastOf(pet);
  const heading = (here.yaw * Math.PI) / 180;
  const beast = Beast.create(species, {
    ...options,
    x: here.x - Math.sin(heading) * BESIDE,
    y: here.y + Math.cos(heading) * BESIDE,
    z: here.z,
    yaw: here.yaw,
    preferredOwnerId: player.id,
  });
  shown.set(pet.characterId, { type: BEAST, player, petId: pet.id, name: pet.name, beast, area: here.area, world: here.world, isWaiting: false });
  beast.follow(player, Kinds.followOptions(pet));
  send(player, "walking", { isWalking: true });
}

function show(player, pet) {
  const { characterId } = pet;
  if ((pauses.get(characterId) ?? 0) > Date.now()) return;
  try {
    if (pet.place === Kinds.FOLLOW) letWalk(player, pet);
    else putOnShoulder(player, pet);
    pauses.delete(characterId);
  } catch (err) {
    hide(characterId);
    pauses.set(characterId, Date.now() + RETRY_MS);
    report(err);
  }
}

function resume(record, pet) {
  if (record.beast.follow(record.player, Kinds.followOptions(pet)) === false) hide(pet.characterId);
  else shown.set(pet.characterId, { ...record, isWaiting: false });
}

function watchBeast(record, pet) {
  const here = locate(record.player);
  if (!here) return;
  if (here.area !== record.area || here.world !== record.world || record.name !== pet.name) {
    hide(pet.characterId);
    return;
  }
  if (record.isWaiting) {
    const { x, y, z } = record.beast.position;
    if (distance(here, { ...here, x, y, z }) > settings.stay) resume(record, pet);
  } else if (record.beast.movement.mode !== Kinds.FOLLOW) resume(record, pet);
}

function watch(record, player, pet) {
  const type = pet.place === Kinds.FOLLOW ? BEAST : PERCH;
  if (record.type !== type || record.player.id !== player.id || record.petId !== pet.id) hide(pet.characterId);
  else if (type === BEAST) watchBeast(record, pet);
  else if (!isOwnPerch(player, record)) shown.delete(pet.characterId);
}

function stateOf(characterId) {
  const pet = Pets.of(characterId);
  const player = pet ? Characters.playerOf(characterId) : null;
  if (!player) return HOME;
  const reason = reasonToHide(player, pet);
  if (reason) return reason;
  const record = shown.get(characterId);
  if (!record) return "coming";
  if (record.type === PERCH) return Kinds.SHOULDER;
  return record.isWaiting ? "waiting" : Kinds.FOLLOW;
}

function refresh(characterId) {
  const pet = Pets.of(characterId);
  const player = pet ? Characters.playerOf(characterId) : null;
  if (!player || !isConnected(player) || !Kinds.get(pet.kind)) {
    hide(characterId);
    return;
  }
  try {
    if (reasonToHide(player, pet)) hide(characterId);
    else if (shown.has(characterId)) watch(shown.get(characterId), player, pet);
    if (!shown.has(characterId) && !reasonToHide(player, pet)) show(player, pet);
  } catch (err) {
    report(err);
  }
  const state = stateOf(characterId);
  if (states.get(characterId) === state) return;
  states.set(characterId, state);
  onChange(player);
}

function tick() {
  const now = Date.now();
  const passed = now - lastTick;
  lastTick = now;
  for (const { characterId } of Pets.all()) {
    if (shown.has(characterId)) Care.drain(characterId, passed);
    refresh(characterId);
  }
}

function toggleWaiting(characterId) {
  const record = shown.get(characterId);
  const pet = Pets.of(characterId);
  if (!pet || record?.type !== BEAST) return false;
  if (record.isWaiting) resume(record, pet);
  else {
    record.beast.stop("relax");
    shown.set(characterId, { ...record, isWaiting: true });
  }
  refresh(characterId);
  return true;
}

function noteGroup({ scope, id, group, grade }) {
  if (scope !== "character" || group !== DUELIST) return;
  if (grade === null || grade === undefined) duelists.delete(id);
  else duelists.add(id);
  refresh(id);
}

function noteFlight(player, isFlying) {
  if (isFlying) flyers.add(player.id);
  else flyers.delete(player.id);
  const character = Characters.active(player);
  if (character) refresh(character.id);
}

function endTrial(player) {
  const trial = trials.get(player.id);
  if (!trial) return;
  clearTimeout(trial.timer);
  trials.delete(player.id);
  try {
    if (isConnected(player) && isOwnPerch(player, trial)) player.setPerch(null);
  } catch (err) {
    report(err);
  }
}

function tryOn(player, animal) {
  endTrial(player);
  const options = Kinds.perchOf(animal);
  if (!options || player.getPerch()) return;
  trials.set(player.id, { ...wear(player, options), timer: setTimeout(() => endTrial(player), shops.tryOnMs) });
}

function leave(player, characterId) {
  endTrial(player);
  flyers.delete(player.id);
  hide(characterId);
  states.delete(characterId);
  pauses.delete(characterId);
  duelists.delete(characterId);
}

function clear() {
  for (const characterId of [...shown.keys()]) hide(characterId);
  for (const { player } of Characters.sessions()) endTrial(player);
}

function setUp(change) {
  onChange = change;
}

module.exports = { setUp, tick, refresh, hide, stateOf, isShown: (id) => shown.has(id), toggleWaiting, noteGroup, noteFlight, tryOn, endTrial, leave, clear };
