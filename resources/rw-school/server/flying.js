// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { RESOURCE, logError, plays, tell } = require("./base.js");
const { flying } = require("./config.js");

const Characters = Core.service("characters");
const Inventory = Core.service("inventory");
const Meta = Core.service("meta");
const Locale = Core.locale(RESOURCE);

const LOAN_BROOM = "rw-school:loanBroom";
const BROOM = "rw-school:broom";
const PENDING = "pending";
const LOANED = "loan";
const OWN = "own";

const warned = new Set();
const queues = new Map();

function isAvailable() {
  return Core.has("inventory") && Core.has("meta");
}

function knows(item) {
  if (Inventory.knows(item)) return true;
  if (!warned.has(item)) console.warn(`[${RESOURCE}] The game does not know the item ${item}, it is not handed out.`);
  warned.add(item);
  return false;
}

async function hasLoan(characterId) {
  return ((await Meta.get(characterId, LOAN_BROOM)) ?? null) !== null;
}

async function hasBroom(player) {
  const brooms = [...new Set([flying.loanBroom, flying.ownBroom])];
  const hits = await Promise.all(brooms.map((item) => Inventory.has(player, item)));
  return hits.some(Boolean);
}

function inTurn(characterId, task) {
  const next = (queues.get(characterId) ?? Promise.resolve()).then(task);
  const quiet = next.catch(() => {});
  queues.set(characterId, quiet);
  quiet.then(() => {
    if (queues.get(characterId) === quiet) queues.delete(characterId);
  });
  return next;
}

async function giveLoanBroom(player, characterId, lessonId) {
  try {
    if (!plays(player, characterId)) return false;
    return Boolean(await Inventory.give(player, flying.loanBroom, 1, { module: RESOURCE, reason: `Loan broom for lesson ${lessonId}` }));
  } catch (err) {
    logError(err);
    return false;
  }
}

async function lendOut(player, characterId, lessonId) {
  if (!isAvailable() || !knows(flying.loanBroom) || !plays(player, characterId)) return "";
  const hasMarker = await hasLoan(characterId);
  if (hasMarker && (await Inventory.has(player, flying.loanBroom))) return LOANED;
  if (!hasMarker && (await hasBroom(player))) return OWN;
  if (!plays(player, characterId)) return "";
  if (!hasMarker) await Meta.set(characterId, LOAN_BROOM, lessonId);
  if (!(await giveLoanBroom(player, characterId, lessonId))) {
    await Meta.delete(characterId, LOAN_BROOM);
    return "";
  }
  tell(player, Locale.text("flying.loanBroomGiven"));
  return LOANED;
}

async function takeBack(characterId) {
  if (!isAvailable() || !(await hasLoan(characterId))) return;
  const player = Characters.playerOf(characterId);
  if (!plays(player, characterId)) return;
  const stillHasIt = Boolean(await Inventory.has(player, flying.loanBroom));
  if (!plays(player, characterId)) return;
  if (stillHasIt) await Inventory.take(player, flying.loanBroom, 1, { module: RESOURCE, reason: "Loan broom returned" });
  await Meta.delete(characterId, LOAN_BROOM);
  if (stillHasIt) tell(player, Locale.text("flying.loanBroomReturned"));
}

function lend(player, characterId, lessonId) {
  return inTurn(characterId, () => lendOut(player, characterId, lessonId));
}

function takeLoanBroom(characterId) {
  return inTurn(characterId, () => takeBack(characterId));
}

async function keeps(player, characterId) {
  if (flying.loanBroom !== flying.ownBroom || !(await hasLoan(characterId))) return false;
  await Meta.delete(characterId, LOAN_BROOM);
  return Boolean(await Inventory.has(player, flying.ownBroom));
}

async function giveNew(player, characterId) {
  if ((await Inventory.has(player, flying.ownBroom)) || !plays(player, characterId)) return false;
  return Inventory.give(player, flying.ownBroom, 1, { module: RESOURCE, reason: `Own broom from year ${flying.fromYear}` });
}

async function giveOwn(characterId) {
  if (!isAvailable()) return;
  const player = Characters.playerOf(characterId);
  await Meta.set(characterId, BROOM, PENDING);
  if (!plays(player, characterId) || !knows(flying.ownBroom)) return;
  const hasReceived = (await keeps(player, characterId)) || (await giveNew(player, characterId));
  if (!plays(player, characterId)) return;
  await Meta.delete(characterId, BROOM);
  if (hasReceived) tell(player, Locale.text("flying.ownBroomGiven"), "success");
}

async function onArrival(player, character, takesPart) {
  if (!isAvailable()) return;
  if (!takesPart) await takeLoanBroom(character.id);
  if ((await Meta.get(character.id, BROOM)) === PENDING && plays(player, character.id)) await giveOwn(character.id);
}

module.exports = { LOANED, isAvailable, lend, takeLoanBroom, giveOwn, onArrival };
