// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Hmp = Imports.get("hmp-lib");
const Mysql = Imports.get("hmp-mysql");
const HmpCore = Imports.get("hmp-core");
const Shapes = require("./shapes");

function active(player) {
  return Shapes.character(HmpCore.characters.active(player));
}

function isActive(player, characterId) {
  return HmpCore.characters.active(player)?.id === characterId;
}

function session(player) {
  const current = HmpCore.sessions.get(player);
  return current ? Shapes.session(current) : null;
}

function sessions() {
  return HmpCore.sessions.all().map((current) => Shapes.session(current));
}

function playerOf(characterId) {
  return HmpCore.sessions.all().find((current) => current.character?.id === characterId)?.player ?? null;
}

function find(text, asker) {
  return Hmp.player.find(text, asker);
}

function byNumber(number) {
  return Hmp.player.byId(number);
}

async function names(characterIds) {
  if (!characterIds.length) return [];
  const rows = await Mysql.query(`SELECT id, name FROM hmp_characters WHERE id IN (${characterIds.map(() => "?").join(", ")})`, characterIds);
  return rows.map((row) => ({ id: Number(row.id), name: String(row.name) }));
}

async function byName(name) {
  const rows = await Mysql.query("SELECT id, name FROM hmp_characters WHERE name = ? AND status = 'active' ORDER BY id LIMIT 2", [name]);
  return rows.map((row) => ({ id: Number(row.id), name: String(row.name) }));
}

module.exports = { active, isActive, session, sessions, playerOf, find, byNumber, names, byName };
