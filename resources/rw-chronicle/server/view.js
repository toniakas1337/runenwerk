// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { notes, reading } = require("./config.js");
const { logError } = require("./base.js");
const Entries = require("./entries.js");
const Milestones = require("./milestones.js");
const Near = require("./near.js");
const Words = require("./words.js");

const House = Core.service("house");
const Permissions = Core.service("permissions");

const REMOVE = "warn";

async function readHouse(characterId) {
  if (!Core.has("house")) return null;
  try {
    return await House.of(characterId);
  } catch (err) {
    logError(err);
    return null;
  }
}

async function canRemove(player) {
  return Core.has("permissions") && (await Permissions.can(player, REMOVE)) === true;
}

function pickChapter(chapters, wanted) {
  return chapters.find((chapter) => chapter.schoolYear === wanted) ?? chapters.at(-1) ?? null;
}

function showEntry(entry) {
  const { id, kind, at, visibility } = entry;
  return { id, kind, at, isPublic: visibility === "public", text: Words.describe(entry) };
}

async function readNotes(characterId) {
  const written = await Entries.countToday(characterId, "note");
  return { ...notes, left: Math.max(0, notes.perDay - written) };
}

async function read(player, reader, owner, wanted) {
  const isOwn = reader.id === owner.id;
  const visibilities = isOwn ? Entries.OWN : Entries.PUBLIC;
  const [chapters, milestones, house, isStaff, ownNotes] = await Promise.all([
    Entries.chapters(owner.id, visibilities),
    Milestones.read(owner.id),
    readHouse(owner.id),
    canRemove(player),
    isOwn ? readNotes(owner.id) : null,
  ]);
  const chapter = pickChapter(chapters, wanted);
  const entries = chapter ? await Entries.ofChapter(owner.id, visibilities, chapter.schoolYear) : [];
  return {
    owner: { id: owner.id, name: owner.name, house: house || null },
    isOwn,
    canRemove: isStaff,
    milestones,
    chapters,
    chapter: chapter ? chapter.schoolYear : null,
    entries: entries.map(showEntry),
    nearby: isOwn ? Near.around(player) : [],
    metres: reading.metres,
    notes: ownNotes,
  };
}

module.exports = { read, canRemove };
