// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { rating: rules } = require("./config.js");
const { Locale, inform } = require("./base.js");
const { houseOf } = require("./houses.js");
const { toDateTime, midnight } = require("./time.js");
const { changed } = require("./signal.js");
const Ratings = require("./ratings.js");
const Seasons = require("./seasons.js");

const Characters = Core.service("characters");
const Db = Core.service("db");

const OUTCOMES = ["win", "forfeit", "draw"];
const COUNTED = "";
const EARLY = "duel.early";
const PAIR = "duel.pair";

function isId(value) {
  return Number.isInteger(value) && value > 0;
}

function isValid({ a, b, outcome, winner }) {
  if (!isId(a) || !isId(b) || a === b || !OUTCOMES.includes(outcome)) return false;
  return outcome === "draw" ? winner === null || winner === undefined : winner === a || winner === b;
}

function orderPair(a, b) {
  return a < b ? [a, b] : [b, a];
}

async function countToday(low, high) {
  const rows = await Db.query("SELECT COUNT(*) AS amount FROM rw_club_duel WHERE low_id = ? AND high_id = ? AND is_counted = 1 AND fought_at >= ?", [
    low,
    high,
    toDateTime(midnight(Date.now())),
  ]);
  return Number(rows[0].amount);
}

async function whyNot({ outcome, seconds }, low, high) {
  if (outcome === "forfeit" && seconds < rules.forfeitSeconds) return EARLY;
  return (await countToday(low, high)) >= rules.pairPerDay ? PAIR : COUNTED;
}

function scoreOf(id, winner) {
  if (!winner) return 0.5;
  return winner === id ? 1 : 0;
}

async function raise(row, change, score) {
  return {
    ...row,
    house: await houseOf(row.id, row.house),
    rating: row.rating + change,
    duels: row.duels + 1,
    wins: row.wins + (score === 1 ? 1 : 0),
    losses: row.losses + (score === 0 ? 1 : 0),
    draws: row.draws + (score === 0.5 ? 1 : 0),
  };
}

function lowChange(low, high, winner) {
  if (winner === high.id) return -Ratings.changeFor(high.rating, low.rating, 1);
  return Ratings.changeFor(low.rating, high.rating, scoreOf(low.id, winner));
}

function note(seasonId, [low, high], { winner, outcome, seconds }, isCounted, change) {
  return Db.query(
    `INSERT INTO rw_club_duel (season_id, low_id, high_id, winner_id, outcome, seconds, is_counted, low_change, high_change, fought_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [seasonId, low, high, winner ?? null, outcome, Math.max(0, Math.round(seconds) || 0), isCounted ? 1 : 0, change, -change, toDateTime(Date.now())],
  );
}

function signed(number) {
  return number < 0 ? `−${-number}` : `+${number}`;
}

function tellUncounted(pair, reason) {
  const text = Locale.text(reason, { seconds: rules.forfeitSeconds, count: rules.pairPerDay });
  for (const id of pair) inform(Characters.playerOf(id), text);
}

async function rate(result) {
  if (!isValid(result)) return;
  const pair = orderPair(result.a, result.b);
  const season = await Seasons.current();
  const reason = await whyNot(result, ...pair);
  if (reason !== COUNTED) {
    await note(season.id, pair, result, false, 0);
    tellUncounted(pair, reason);
    return;
  }
  const [low, high] = await Promise.all(pair.map((id) => Ratings.read(season.id, id)));
  const change = lowChange(low, high, result.winner);
  const raised = await Promise.all([
    raise(low, change, scoreOf(low.id, result.winner)),
    raise(high, -change, scoreOf(high.id, result.winner)),
  ]);
  await note(season.id, pair, result, true, change);
  await Ratings.write(season.id, raised);
  for (const [index, { id, rating }] of raised.entries()) {
    inform(Characters.playerOf(id), Locale.text("duel.counted", { change: signed(index ? -change : change), rating }));
  }
  changed();
}

async function houseChanged({ characterId, house }) {
  if (!isId(characterId)) return;
  const season = await Seasons.current();
  if (await Ratings.moveHouse(season.id, characterId, house ?? null)) changed();
}

module.exports = { rate, houseChanged };
