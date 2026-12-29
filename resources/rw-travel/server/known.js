// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { reach, floo } = require("./config.js");
const { Locale, report, safe, plays, inform, locate, distance } = require("./base.js");
const Places = require("./places.js");

const Characters = Core.service("characters");
const Db = Core.service("db");

const known = new Map();

function knows(characterId, place) {
  return place.isKnown || known.get(characterId)?.has(place.id) === true;
}

async function load(player, characterId) {
  if (known.has(characterId)) return;
  const rows = await Db.query("SELECT place_id FROM rw_travel_known WHERE character_id = ?", [characterId]);
  if (known.has(characterId) || !plays(player, characterId)) return;
  known.set(characterId, new Set(rows.map((row) => Number(row.place_id))));
}

function forget(characterId) {
  known.delete(characterId);
}

async function learn(player, characterId, place) {
  const mine = known.get(characterId);
  if (!mine || knows(characterId, place)) return;
  known.set(characterId, new Set([...mine, place.id]));
  try {
    await Db.query("INSERT IGNORE INTO rw_travel_known (character_id, place_id, known_at) VALUES (?, ?, NOW())", [characterId, place.id]);
  } catch (err) {
    known.set(characterId, new Set([...(known.get(characterId) ?? [])].filter((id) => id !== place.id)));
    throw err;
  }
  inform(player, Locale.text("floo.discovered", { title: place.title }), "success");
}

function lookAround() {
  const fireplaces = Places.fireplaces().filter(({ isKnown }) => !isKnown);
  if (!fireplaces.length) return;
  for (const { player, character } of Characters.sessions()) {
    if (!character || !known.has(character.id)) continue;
    const here = locate(player);
    const found = fireplaces.filter((place) => !knows(character.id, place) && distance(here, place.spot) <= reach);
    for (const place of found) learn(player, character.id, place).catch(report);
  }
}

function setUp() {
  setInterval(safe(lookAround), floo.lookMs);
}

module.exports = { setUp, load, forget, knows, learn };
