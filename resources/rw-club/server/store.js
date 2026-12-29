// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { toDateTime, toMs } = require("./time.js");

const Db = Core.service("db");

function idOrNull(value) {
  return value === null || value === undefined ? null : Number(value);
}

function shapeEntry(row) {
  return { id: Number(row.character_id), name: String(row.name), house: row.house === null ? null : String(row.house), isOut: Number(row.is_out) === 1 };
}

function shapeBout(row) {
  return {
    round: Number(row.round),
    slot: Number(row.slot),
    a: idOrNull(row.a_id),
    b: idOrNull(row.b_id),
    winner: idOrNull(row.winner_id),
    status: String(row.status),
    result: row.result === null ? null : String(row.result),
    draws: Number(row.draws),
    dueAt: 0,
  };
}

async function load() {
  const [row] = await Db.query("SELECT * FROM rw_club_tournament WHERE status <> 'cancelled' ORDER BY id DESC LIMIT 1");
  if (!row) return null;
  const id = Number(row.id);
  const entries = await Db.query("SELECT * FROM rw_club_entry WHERE tournament_id = ? ORDER BY signed_at, character_id", [id]);
  const bouts = await Db.query("SELECT * FROM rw_club_bout WHERE tournament_id = ? ORDER BY round, slot", [id]);
  return {
    id,
    title: String(row.title),
    leader: { id: Number(row.leader_id), name: String(row.leader_name) },
    status: String(row.status),
    place: JSON.parse(row.place),
    winner: idOrNull(row.winner_id),
    openedAt: toMs(row.opened_at),
    startedAt: toMs(row.started_at),
    endedAt: toMs(row.ended_at),
    entries: entries.map(shapeEntry),
    bouts: bouts.map(shapeBout),
  };
}

async function create({ title, leader, place, status, openedAt }) {
  const added = await Db.query("INSERT INTO rw_club_tournament (title, leader_id, leader_name, status, place, opened_at) VALUES (?, ?, ?, ?, ?, ?)", [
    title,
    leader.id,
    leader.name,
    status,
    JSON.stringify(place),
    toDateTime(openedAt),
  ]);
  return Number(added.insertId);
}

async function addEntry(tournamentId, { id, name, house }) {
  await Db.query("INSERT IGNORE INTO rw_club_entry (tournament_id, character_id, name, house, signed_at) VALUES (?, ?, ?, ?, ?)", [
    tournamentId,
    id,
    name,
    house,
    toDateTime(Date.now()),
  ]);
}

async function removeEntries(tournamentId, characterIds) {
  if (!characterIds.length) return;
  const slots = characterIds.map(() => "?").join(", ");
  await Db.query(`DELETE FROM rw_club_entry WHERE tournament_id = ? AND character_id IN (${slots})`, [tournamentId, ...characterIds]);
}

async function markOut(tournamentId, characterId) {
  await Db.query("UPDATE rw_club_entry SET is_out = 1 WHERE tournament_id = ? AND character_id = ?", [tournamentId, characterId]);
}

async function clearBouts(tournamentId) {
  await Db.query("DELETE FROM rw_club_bout WHERE tournament_id = ?", [tournamentId]);
}

async function saveBouts(tournamentId, bouts) {
  if (!bouts.length) return;
  const values = bouts.flatMap(({ round, slot, a, b, winner, status, result, draws }) => [tournamentId, round, slot, a, b, winner, status, result, draws]);
  await Db.query(
    `INSERT INTO rw_club_bout (tournament_id, round, slot, a_id, b_id, winner_id, status, result, draws)
     VALUES ${bouts.map(() => "(?, ?, ?, ?, ?, ?, ?, ?, ?)").join(", ")}
     ON DUPLICATE KEY UPDATE a_id = VALUES(a_id), b_id = VALUES(b_id), winner_id = VALUES(winner_id),
       status = VALUES(status), result = VALUES(result), draws = VALUES(draws)`,
    values,
  );
}

async function begin(tournamentId, startedAt) {
  await Db.query("UPDATE rw_club_tournament SET status = 'running', started_at = ? WHERE id = ?", [toDateTime(startedAt), tournamentId]);
}

async function close(tournamentId, status, winner, endedAt) {
  await Db.query("UPDATE rw_club_tournament SET status = ?, winner_id = ?, ended_at = ? WHERE id = ?", [
    status,
    winner,
    toDateTime(endedAt),
    tournamentId,
  ]);
}

module.exports = { load, create, addEntry, removeEntries, markOut, clearBouts, saveBouts, begin, close };
