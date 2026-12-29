// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { RESOURCE, notes, reading } = require("./config.js");
const { Locale, inform } = require("./base.js");
const Entries = require("./entries.js");
const Near = require("./near.js");
const View = require("./view.js");

const Characters = Core.service("characters");

const UNSEEN = /[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u2069\ufeff\s]+/g;

const told = new Map();

class Refusal extends Error {}

function refuse(key, values) {
  throw new Refusal(Locale.text(key, values));
}

function demandNear(player, owner) {
  const other = Characters.playerOf(owner.id);
  if (!other || !Near.isNear(player, other)) refuse("reading.tooFar", { name: owner.name });
  return other;
}

function tellOwner(other, reader, owner) {
  if (!reading.tellsOwner) return;
  const now = Date.now();
  for (const [pair, until] of told) if (until <= now) told.delete(pair);
  const pair = `${reader.id}:${owner.id}`;
  if (told.has(pair)) return;
  told.set(pair, now + reading.tellPause);
  inform(other, Locale.text("reading.told", { name: reader.name }));
}

function own({ character }) {
  return { owner: character };
}

function read({ player, character }, data) {
  const other = Characters.playerOf(data.characterId);
  const owner = other ? Characters.active(other) : null;
  if (!owner) refuse("reading.gone");
  demandNear(player, owner);
  tellOwner(other, character, owner);
  return { owner };
}

function turn({ player, character, owner }, data) {
  if (owner.id !== character.id) demandNear(player, owner);
  return { schoolYear: Number.isInteger(data.schoolYear) ? data.schoolYear : null };
}

async function note({ character }, data) {
  const text = typeof data.text === "string" ? data.text.replace(UNSEEN, " ").trim() : "";
  if (!text) refuse("notes.empty");
  if (text.length > notes.maxLength) refuse("notes.tooLong", { max: notes.maxLength });
  if ((await Entries.countToday(character.id, "note")) >= notes.perDay) refuse("notes.enough");
  const visibility = data.isPublic === true ? "public" : "private";
  await Entries.add(character.id, { kind: "note", key: "entries.note", values: { text }, visibility });
  return { owner: character, schoolYear: undefined, text: Locale.text("notes.written") };
}

async function show({ character, owner }, data) {
  if (owner.id !== character.id || !Number.isInteger(data.id)) refuse("reading.noEntry");
  const isPublic = data.isPublic === true;
  if (!(await Entries.setVisibility(character.id, data.id, isPublic ? "public" : "private"))) refuse("reading.noEntry");
  return { text: Locale.text(isPublic ? "reading.shown" : "reading.hidden") };
}

async function remove({ player, character, owner }, data) {
  if (!(await View.canRemove(player))) refuse("staff.forbidden");
  const other = owner.id === character.id ? null : demandNear(player, owner);
  if (!Number.isInteger(data.id) || !(await Entries.setVisibility(owner.id, data.id, "removed"))) refuse("reading.noEntry");
  if (other) inform(other, Locale.text("staff.told"));
  console.info(`[${RESOURCE}] Entry ${data.id} of ${owner.name} (${owner.id}) removed by ${character.name}, account ${player.accountId}`);
  return { text: Locale.text("staff.removed") };
}

module.exports = { Refusal, ACTIONS: new Map(Object.entries({ own, read, turn, note, show, remove })) };
