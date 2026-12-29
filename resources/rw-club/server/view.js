// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const { rating, board: limits, tournament: rules } = require("./config.js");
const { houseOf } = require("./houses.js");
const Bouts = require("./bouts.js");
const Crowd = require("./crowd.js");
const Ratings = require("./ratings.js");
const Seasons = require("./seasons.js");
const Tournament = require("./tournament.js");

const PAGE_RULES = {
  pairPerDay: rating.pairPerDay,
  minDuels: rating.minDuels,
  start: rating.start,
  bestOfHouse: limits.bestOfHouse,
  metres: rules.metres,
  minPlayers: rules.minPlayers,
  maxPlayers: rules.maxPlayers,
  titleMax: Tournament.TITLE_MAX,
};

function showBout(bout) {
  const { dueAt, ...rest } = bout;
  return { ...rest, remaining: Bouts.isActive(bout) ? Math.max(0, dueAt - Date.now()) : 0 };
}

function showEvening(player, character) {
  const state = Tournament.read();
  if (!state) return null;
  const { id, title, leader, status, winner, endedAt, entries, bouts, place } = state;
  const entry = Tournament.entryOf(character.id);
  return {
    id,
    title,
    leader: leader.name,
    isLeader: leader.id === character.id,
    status,
    winner,
    endedAt,
    entries,
    bouts: bouts.map(showBout),
    isSigned: Boolean(entry) && !entry.isOut,
    isNear: Crowd.isAt(player, place, rules.radius),
  };
}

async function read(player, character, seasonId) {
  const current = await Seasons.current();
  const seasons = await Seasons.list(current.id);
  const season = seasons.find(({ id }) => id === seasonId) ?? current;
  const [board, own, house, canLead] = await Promise.all([
    Ratings.board(season.id),
    Ratings.own(season.id, character.id),
    houseOf(character.id),
    Crowd.canLead(player),
  ]);
  return {
    me: { id: character.id, name: character.name, house },
    canLead,
    season: { ...season, isCurrent: season.id === current.id },
    seasons: seasons.map(({ id }) => id),
    board,
    own,
    evening: showEvening(player, character),
    rules: PAGE_RULES,
  };
}

module.exports = { read };
