// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { logError } = require("./base.js");
const { daysSince } = require("./time.js");
const Entries = require("./entries.js");
const Tally = require("./tally.js");

const School = Core.service("school");

const LAST_YEAR = 7;

async function readYear(characterId) {
  if (!Core.has("school")) return null;
  try {
    return await School.year(characterId);
  } catch (err) {
    logError(err);
    return null;
  }
}

async function read(characterId) {
  const [tally, start, year] = await Promise.all([Tally.read(characterId), Entries.firstAt(characterId), readYear(characterId)]);
  return {
    year: year === null ? null : Math.min(year, LAST_YEAR),
    hasGraduated: year !== null && year > LAST_YEAR,
    spells: tally.spells ?? 0,
    duels: tally.duels ?? 0,
    duelsWon: tally.duelsWon ?? 0,
    days: start ? daysSince(start) : 1,
  };
}

module.exports = { read };
