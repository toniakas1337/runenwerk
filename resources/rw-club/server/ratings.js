// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { rating: rules, board: limits } = require("./config.js");

const Characters = Core.service("characters");
const Db = Core.service("db");

const HOUSES = ["gryffindor", "hufflepuff", "ravenclaw", "slytherin"];
const SCALE = 400;
const COLUMNS = "character_id, house, rating, duels, wins, losses, draws";

const boards = new Map();

function shape(row) {
  return {
    id: Number(row.character_id),
    house: row.house === null ? null : String(row.house),
    rating: Number(row.rating),
    duels: Number(row.duels),
    wins: Number(row.wins),
    losses: Number(row.losses),
    draws: Number(row.draws),
  };
}

function blank(id) {
  return { id, house: null, rating: rules.start, duels: 0, wins: 0, losses: 0, draws: 0 };
}

function changeFor(own, other, score) {
  const expected = 1 / (1 + 10 ** ((other - own) / SCALE));
  const change = Math.round(rules.step * (score - expected));
  return score === 1 ? Math.max(1, change) : change;
}

async function read(seasonId, characterId) {
  const rows = await Db.query(`SELECT ${COLUMNS} FROM rw_club_rating WHERE season_id = ? AND character_id = ?`, [seasonId, characterId]);
  return rows.length ? shape(rows[0]) : blank(characterId);
}

async function write(seasonId, entries) {
  const values = entries.flatMap(({ id, house, rating, duels, wins, losses, draws }) => [seasonId, id, house, rating, duels, wins, losses, draws]);
  await Db.query(
    `INSERT INTO rw_club_rating (season_id, ${COLUMNS}) VALUES ${entries.map(() => "(?, ?, ?, ?, ?, ?, ?, ?)").join(", ")}
     ON DUPLICATE KEY UPDATE house = VALUES(house), rating = VALUES(rating), duels = VALUES(duels),
       wins = VALUES(wins), losses = VALUES(losses), draws = VALUES(draws)`,
    values,
  );
  boards.delete(seasonId);
}

async function moveHouse(seasonId, characterId, house) {
  const moved = await Db.query("UPDATE rw_club_rating SET house = ? WHERE season_id = ? AND character_id = ?", [house, seasonId, characterId]);
  boards.delete(seasonId);
  return moved.affectedRows > 0;
}

function withPlaces(rows) {
  return rows.map((row) => ({ ...row, place: rows.findIndex(({ rating }) => rating === row.rating) + 1 }));
}

async function readRanking(seasonId) {
  const rows = await Db.query(
    `SELECT ${COLUMNS} FROM rw_club_rating WHERE season_id = ? AND duels >= ?
     ORDER BY rating DESC, wins DESC, character_id LIMIT ${limits.rows}`,
    [seasonId, rules.minDuels],
  );
  const ranked = withPlaces(rows.map(shape));
  const names = new Map((await Characters.names(ranked.map(({ id }) => id))).map(({ id, name }) => [id, name]));
  return ranked.map((row) => ({ ...row, name: names.get(row.id) ?? "" }));
}

async function readHouses(seasonId) {
  const rows = await Db.query(
    `SELECT house, COUNT(*) AS members, SUM(wins) AS wins, SUM(IF(place <= ?, rating, 0)) AS best, SUM(place <= ?) AS counted
     FROM (
       SELECT house, rating, wins, ROW_NUMBER() OVER (PARTITION BY house ORDER BY rating DESC, character_id) AS place
       FROM rw_club_rating WHERE season_id = ? AND duels >= ? AND house IS NOT NULL
     ) AS ranked GROUP BY house`,
    [limits.bestOfHouse, limits.bestOfHouse, seasonId, rules.minDuels],
  );
  const found = new Map(rows.map((row) => [String(row.house), row]));
  return HOUSES.map((house) => {
    const { members = 0, wins = 0, best = 0, counted = 0 } = found.get(house) ?? {};
    const sum = Number(best) + (limits.bestOfHouse - Number(counted)) * rules.start;
    return { house, members: Number(members), wins: Number(wins), rating: Math.round(sum / limits.bestOfHouse) };
  }).sort((a, b) => b.rating - a.rating || b.wins - a.wins);
}

async function readBoard(seasonId) {
  const [rows, houses] = await Promise.all([readRanking(seasonId), readHouses(seasonId)]);
  return { rows, houses };
}

function board(seasonId) {
  if (!boards.has(seasonId)) {
    const reading = readBoard(seasonId);
    boards.set(seasonId, reading);
    reading.catch(() => {
      if (boards.get(seasonId) === reading) boards.delete(seasonId);
    });
  }
  return boards.get(seasonId);
}

async function own(seasonId, characterId) {
  const row = await read(seasonId, characterId);
  const missing = Math.max(0, rules.minDuels - row.duels);
  if (missing) return { ...row, place: null, missing };
  const above = await Db.query("SELECT COUNT(*) AS amount FROM rw_club_rating WHERE season_id = ? AND duels >= ? AND rating > ?", [
    seasonId,
    rules.minDuels,
    row.rating,
  ]);
  return { ...row, place: Number(above[0].amount) + 1, missing };
}

module.exports = { changeFor, read, write, moveHouse, board, own };
