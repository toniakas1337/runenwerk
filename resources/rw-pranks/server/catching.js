// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { RESOURCE, SECOND_MS, catching, points, reputation } = require("./config.js");
const { Locale, Refusal, refuse, logError, attempt, inTurn, send, inform, announce } = require("./base.js");
const Detention = require("./detention.js");
const People = require("./people.js");
const Place = require("./place.js");
const RedHanded = require("./redhanded.js");
const Records = require("./records.js");
const Traps = require("./traps.js");

const Characters = Core.service("characters");
const House = Core.service("house", ["standings", "award"]);
const HousePoints = Core.service("housepoints", ["award"]);

const misses = new Map();
const told = new Map();

function suspects(player) {
  return Characters.sessions().filter(({ player: other, character }) => character && other.id !== player.id && RedHanded.is(character.id));
}

function pick(player) {
  const here = Place.locate(player);
  if (!here) return null;
  const inView = suspects(player)
    .map((session) => ({ ...session, there: Place.locate(session.player) }))
    .filter(({ there }) => there && Place.isNear(here, there, catching) && Place.angle(here, there) <= catching.view);
  return inView.sort((a, b) => Place.angle(here, a.there) - Place.angle(here, b.there))[0] ?? null;
}

function demandPatience(character) {
  const rest = (misses.get(character.id) ?? 0) - Date.now();
  if (rest > 0) throw new Refusal(Locale.plural("catch.wait", Math.ceil(rest / SECOND_MS)));
}

async function dueFor(student, count) {
  if (!student.house || !points.steps.length || !Core.has("house")) return 0;
  const step = points.steps[Math.min(count, points.steps.length - 1)];
  const left = Math.max(0, points.perDay - (await Records.today(student.id)).points);
  const standing = (await House.standings()).find((row) => String(row.house).toLowerCase() === student.house)?.points ?? 0;
  return Math.max(0, Math.min(step, left, standing));
}

async function deduct(student, amount, context) {
  if (Core.has("housepoints")) return HousePoints.award(student.id, -amount, context);
  await House.award(student.house, -amount, context);
  return true;
}

async function charge(id, student, player, count) {
  try {
    const amount = await dueFor(student, count);
    if (!amount) return 0;
    const context = { module: RESOURCE, actor: player, reason: Locale.text("catch.reason", { name: student.name }), reference: `${RESOURCE}:${id}` };
    if (!(await deduct(student, amount, context))) return 0;
    await Records.setPoints(id, amount);
    return amount;
  } catch (err) {
    logError(err);
    return 0;
  }
}

async function write(entries, student, catcher, role) {
  const ids = await Promise.all(entries.map((entry) => entry.record));
  const before = await Records.summary(student.id);
  const loss = Math.min(reputation.loss, before.fame);
  for (const [n, id] of ids.entries()) await Records.markCaught(id, { catchId: ids[0], catcher, role, loss: n ? 0 : loss });
  return { id: ids[0], count: before.caught };
}

function tellBoth(player, target, student, catcher, amount) {
  const values = { student: student.name, catcher: catcher.name };
  inform(player, amount ? Locale.plural("catch.donePoints", amount, values) : Locale.text("catch.done", values), "success");
  inform(target, amount ? Locale.plural("catch.caughtPoints", amount, values) : Locale.text("catch.caught", values), "warning");
}

async function seize(player, catcher, role, { player: target, character }) {
  const entries = RedHanded.take(character.id);
  if (!entries.length) refuse("catch.gone");
  Traps.clearOf(character.id);
  await inTurn(`fame:${character.id}`, async () => {
    const student = People.get(character.id) ?? (await People.refresh(target, character));
    const { id, count } = await write(entries, student, catcher, role);
    const amount = await charge(id, student, player, count);
    tellBoth(player, target, student, catcher, amount);
    const hasDetention = await Detention.impose(target, student, catcher);
    announce("rw:pranks:caught", { characterId: student.id, catcherId: catcher.id, role, house: student.house, points: amount, count: count + 1, hasDetention });
    console.info(`[${RESOURCE}] Character ${student.id} caught by character ${catcher.id} (${role}), ${amount} points`);
  });
}

async function grab(player) {
  const character = Characters.active(player);
  if (!character) refuse("noCharacter");
  const catcher = await People.refresh(player, character);
  const role = People.role(player, catcher);
  if (!role || !Characters.isActive(player, character.id)) refuse("catch.forbidden");
  demandPatience(character);
  const found = pick(player);
  if (!found) {
    misses.set(character.id, Date.now() + catching.missPause);
    refuse("catch.nobody");
  }
  await seize(player, catcher, role, found);
}

function canCatch(player, character) {
  if (!RedHanded.isAnyone() || !People.role(player, People.get(character.id))) return false;
  const here = Place.locate(player);
  return suspects(player).some((session) => Place.distance(here, Place.locate(session.player)) <= catching.notice);
}

function watch() {
  for (const { player, character } of Characters.sessions()) {
    const isNear = Boolean(character) && attempt(() => canCatch(player, character)) === true;
    if (isNear === (told.get(player.id) ?? false)) continue;
    told.set(player.id, isNear);
    send(player, "rw-pranks:rights", { canCatch: isNear });
  }
}

module.exports = {
  grab,
  watch,
  forget: (characterId) => misses.delete(characterId),
  forgetPlayer: (playerId) => told.delete(playerId),
};
