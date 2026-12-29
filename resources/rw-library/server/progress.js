// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { reading: rules } = require("./config.js");
const { Locale } = require("./base.js");
const Catalogue = require("./catalogue.js");
const Learning = require("./learning.js");
const Night = require("./night.js");
const Records = require("./records.js");

const Downed = Core.service("downed", ["is"]);

const NIGHT_SLACK_MS = 60000;
const FRESH = { status: "new", sittings: 0, lastAt: 0 };

async function entry(characterId, book, rows) {
  const row = rows.find((other) => other.book === book.id);
  const isDone = row?.status === "done" || (await Learning.knowsFromSchool(characterId, book));
  const base = !row || row.status === "taken" ? { ...FRESH, lastAt: row?.lastAt ?? 0 } : row;
  return { book, isDone, status: isDone ? "done" : base.status, sittings: isDone ? book.sittings : base.sittings, lastAt: base.lastAt };
}

async function read(characterId) {
  const rows = await Records.of(characterId);
  const entries = await Promise.all(Catalogue.offered().map((book) => entry(characterId, book, rows)));
  return { rows, entries: new Map(entries.map((one) => [one.book.id, one])) };
}

function tonight() {
  return Night.since() - NIGHT_SLACK_MS;
}

function sittingsTonight(rows) {
  return rows.filter((row) => row.kind === "forbidden" && row.lastAt >= tonight()).length;
}

function hasStep(entries, step) {
  return [...entries.values()].some((one) => one.isDone && one.book.step === step);
}

function blocks({ rows, entries }, characterId, book) {
  const own = entries.get(book.id);
  if (own.isDone) return Locale.text("reading.known");
  if (!Night.isOn()) return Locale.text("reading.chained");
  if (Core.has("downed") && Downed.is(characterId) === true) return Locale.text("reading.downed");
  const below = Catalogue.stepBelow(book.step);
  if (rules.isStepByStep && below && !hasStep(entries, below)) return Locale.text("reading.tooDark");
  const isNew = own.lastAt < tonight();
  if (!isNew || sittingsTonight(rows) >= rules.perNight) return Locale.text("reading.enoughTonight");
  if (Date.now() - own.lastAt < rules.restMs) return Locale.text("reading.rests");
  return "";
}

module.exports = { read, blocks };
