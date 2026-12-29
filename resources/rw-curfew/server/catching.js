// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { RESOURCE, SECOND_MS, HOUSES, catching, points } = require("./config.js");
const { Locale, logError, inform, announce, run } = require("./base.js");
const Bounds = require("./bounds.js");
const Clock = require("./clock.js");
const People = require("./people.js");
const Place = require("./place.js");
const Records = require("./records.js");
const Watch = require("./watch.js");

const Characters = Core.service("characters");
const Chronicle = Core.service("chronicle", ["add"]);
const House = Core.service("house", ["standings", "award"]);
const HousePoints = Core.service("housepoints", ["award"]);

const pending = new Set();
const misses = new Map();

class Refusal extends Error {}

function refuse(key, values) {
  throw new Refusal(Locale.text(key, values));
}

function canReach(player, other) {
  const here = Place.locate(player);
  const there = Place.locate(other);
  return Boolean(here && there) && Place.isNear(here, there, catching) && Place.angle(here, there) <= catching.view;
}

function pick(player) {
  const here = Place.locate(player);
  if (!here) return null;
  return (
    Characters.sessions()
      .filter(({ player: other, character }) => character && other.id !== player.id && canReach(player, other))
      .filter(({ player: other, character }) => Bounds.isOut(other, People.get(character.id), Watch.night()))
      .map((session) => ({ ...session, wasCaught: Watch.isSpared(session.character.id), angle: Place.angle(here, Place.locate(session.player)) }))
      .sort((a, b) => Number(a.wasCaught) - Number(b.wasCaught) || a.angle - b.angle)[0] ?? null
  );
}

function demandPatience(character) {
  const rest = (misses.get(character.id) ?? 0) - Date.now();
  if (rest > 0) throw new Refusal(Locale.plural("catch.wait", Math.ceil(rest / SECOND_MS)));
}

function miss(character) {
  misses.set(character.id, Date.now() + catching.missPause);
  refuse("catch.nobody");
}

async function dueFor(student, count) {
  if (!student.house || !points.steps.length || !Core.has("house")) return 0;
  const step = points.steps[Math.min(count, points.steps.length - 1)];
  const left = Math.max(0, points.perDay - (await Records.pointsToday(student.id)));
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
    const isDone = await deduct(student, amount, {
      module: RESOURCE,
      actor: player,
      reason: Locale.text("catch.reason", { name: student.name }),
      reference: `${RESOURCE}:${id}`,
    });
    if (!isDone) return 0;
    await Records.setPoints(id, amount);
    return amount;
  } catch (err) {
    logError(err);
    return 0;
  }
}

function houseName(house) {
  return HOUSES.includes(house) ? Locale.text(`page.houses.${house}`) : (house ?? "");
}

function tellBoth(player, target, { student, catcher, amount }) {
  const values = { student: student.name, catcher: catcher.name, house: houseName(student.house) };
  if (!amount) {
    inform(player, Locale.text("catch.done", values), "success");
    inform(target, Locale.text("catch.caught", values), "warning");
    return;
  }
  inform(player, Locale.plural("catch.donePoints", amount, values), "success");
  inform(target, Locale.plural("catch.caughtPoints", amount, values), "warning");
}

function remember(student, catcher) {
  if (!Core.has("chronicle")) return;
  const entry = { module: RESOURCE, kind: "curfew" };
  run(() => Chronicle.add(student.id, { ...entry, key: "chronicle.caught", values: { catcher: catcher.name, catcherId: catcher.id }, mark: "caught" }));
  run(() => Chronicle.add(catcher.id, { ...entry, key: "chronicle.catcher", values: { student: student.name, studentId: student.id }, mark: "catcher" }));
}

async function seize(player, catcher, target, character) {
  const [student, lastAt, summary] = await Promise.all([
    People.refresh(target, character),
    Records.lastAt(character.id),
    Records.summary(character.id),
  ]);
  if (Date.now() - lastAt < catching.pause) {
    Watch.spare(character.id, lastAt + catching.pause);
    refuse("catch.again", { name: character.name });
  }
  const isThere = Characters.isActive(target, character.id) && Characters.isActive(player, catcher.id);
  const role = People.role(player, catcher);
  if (!isThere || !role || !Bounds.isOut(target, student, Watch.night()) || !canReach(player, target)) refuse("catch.gone");

  Watch.spare(character.id, Date.now() + catching.pause);
  const id = await Records.add(student, catcher, role);
  const amount = await charge(id, student, player, summary.count);
  tellBoth(player, target, { student, catcher, amount });
  remember(student, catcher);
  announce("rw:curfew:caught", {
    characterId: student.id,
    catcherId: catcher.id,
    role,
    house: student.house,
    points: amount,
    count: summary.count + 1,
  });
  console.info(`[${RESOURCE}] Character ${student.id} caught by character ${catcher.id} (${role}), ${amount} points`);
}

async function attempt(player) {
  const character = Characters.active(player);
  if (!character) refuse("noCharacter");
  const catcher = await People.refresh(player, character);
  if (!People.role(player, catcher)) refuse("catch.forbidden");
  if (!Clock.isCurfew()) refuse("catch.daytime");
  demandPatience(character);
  const found = pick(player);
  if (!found) miss(character);
  if (found.wasCaught || pending.has(found.character.id)) refuse("catch.again", { name: found.character.name });
  pending.add(found.character.id);
  try {
    await seize(player, catcher, found.player, found.character);
  } finally {
    pending.delete(found.character.id);
  }
}

module.exports = { Refusal, refuse, attempt, forget: (characterId) => misses.delete(characterId) };
