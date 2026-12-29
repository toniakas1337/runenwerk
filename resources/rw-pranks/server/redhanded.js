// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const { catching } = require("./config.js");
const { Locale, run, inform, announce } = require("./base.js");
const Records = require("./records.js");
const Reputation = require("./reputation.js");

const open = new Map();

function entriesOf(characterId) {
  return open.get(characterId) ?? [];
}

function drop(entry) {
  const rest = entriesOf(entry.characterId).filter((other) => other !== entry);
  if (rest.length) open.set(entry.characterId, rest);
  else open.delete(entry.characterId);
}

async function getAway(entry) {
  if (!entriesOf(entry.characterId).includes(entry)) return;
  drop(entry);
  const id = await entry.record;
  if (!entry.victims) await Records.settle(id, "quiet");
  else await Reputation.escape({ ...entry, id });
}

function start(player, character, good, victimIds) {
  const entry = { characterId: character.id, good, victims: victimIds.length, record: Records.add(character.id, good.id, victimIds) };
  entry.timer = setTimeout(() => run(() => getAway(entry)), catching.redHanded);
  open.set(character.id, [...entriesOf(character.id), entry]);
  const seconds = Math.round(catching.redHanded / 1000);
  inform(player, victimIds.length ? Locale.plural("wentOff.hit", victimIds.length, { prank: good.name, seconds }) : Locale.text("wentOff.nobody", { prank: good.name, seconds }), "info");
  return entry.record.then((prankId) => announce("rw:pranks:wentOff", { prankId, characterId: character.id, good: good.id, victims: victimIds }));
}

function take(characterId) {
  const entries = entriesOf(characterId);
  for (const { timer } of entries) clearTimeout(timer);
  open.delete(characterId);
  return entries;
}

async function leave(characterId) {
  for (const { record } of take(characterId)) await Records.settle(await record, "left");
}

module.exports = { start, take, leave, is: (characterId) => open.has(characterId), isAnyone: () => open.size > 0 };
