// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { hours, record } = require("./config.js");
const Clock = require("./clock.js");
const People = require("./people.js");
const Place = require("./place.js");
const Records = require("./records.js");
const Watch = require("./watch.js");

const Characters = Core.service("characters");

const NEARBY_MAX = 5;

function showEntry({ id, name, catcher, role, points, at }) {
  return { id, name, catcher, role: People.roleName(role), points, at };
}

function isBeside(player, other) {
  return Place.distance(Place.locate(player), Place.locate(other)) <= record.radius;
}

function nearby(player) {
  const here = Place.locate(player);
  return Characters.sessions()
    .filter((session) => session.character && session.player.id !== player.id && isBeside(player, session.player))
    .map(({ player: other, character }) => ({ id: character.id, name: character.name, gap: Place.distance(here, Place.locate(other)) }))
    .sort((a, b) => a.gap - b.gap)
    .slice(0, NEARBY_MAX)
    .map(({ id, name }) => ({ id, name }));
}

async function sheet({ id, name }) {
  const [summary, entries] = await Promise.all([Records.summary(id), Records.ofCharacter(id)]);
  return { id, name, house: People.get(id)?.house ?? null, ...summary, entries: entries.map(showEntry) };
}

async function read(player, person) {
  const isCatcher = Boolean(People.role(player, person));
  const [own, tonight] = await Promise.all([sheet(person), isCatcher ? Records.since(Watch.night().since) : []]);
  return {
    isOn: Clock.isCurfew(),
    hours: { start: hours.start, end: hours.end, from: hours.from, to: hours.to },
    clock: { minute: Clock.minuteNow(), perSecond: Clock.minutesPerSecond() },
    isCatcher,
    own,
    tonight: tonight.map(showEntry),
    nearby: isCatcher ? nearby(player) : [],
    metres: record.metres,
  };
}

module.exports = { read, sheet, nearby, isBeside };
