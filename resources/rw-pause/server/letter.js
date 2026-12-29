// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { RESOURCE, QUIT, PAGES, groups, shows } = require("./settings.js");

const House = Core.service("house");
const Money = Core.service("money");
const School = Core.service("school");
const Locale = Core.locale(RESOURCE);
const Windows = Core.windows();

const HOUSES = ["gryffindor", "hufflepuff", "ravenclaw", "slytherin"];

function describe(id, windows) {
  if (id === QUIT || PAGES.includes(id)) {
    return { id, kind: id === QUIT ? "quit" : "page", name: Locale.text(`entries.${id}.name`), about: Locale.text(`entries.${id}.about`) };
  }
  const window = windows.find(({ key }) => key === id);
  return window ? { id, kind: "window", name: window.name, about: window.about } : null;
}

async function readEntries(player) {
  const windows = await Windows.overview(player);
  return groups.map((ids) => ids.map((id) => describe(id, windows)).filter(Boolean)).filter((group) => group.length);
}

async function ask(line, service, run) {
  if (!shows(line) || (service && !Core.has(...service))) return null;
  try {
    return (await run()) ?? null;
  } catch (err) {
    console.warn(`[${RESOURCE}] The line "${line}" cannot be read: ${err.message ?? err}`);
    return null;
  }
}

async function readLive(player, character) {
  const [house, year, purse, lesson, online] = await Promise.all([
    ask("house", ["house", "of"], () => House.of(character.id)),
    ask("year", ["school", "year"], () => School.year(character.id)),
    ask("purse", ["money", "cash"], () => Money.cash(player)),
    ask("lesson", ["school", "next"], () => School.next(character.id)),
    ask("online", null, () => World.getPlayerCount()),
  ]);
  const isKnown = HOUSES.includes(house);
  return {
    name: character.name,
    house: isKnown ? house : "",
    houseName: isKnown ? Locale.text(`houses.${house}`) : "",
    year,
    purse,
    lesson,
    online,
    hasPlace: shows("place"),
    hasRestart: shows("restart"),
  };
}

async function read(player, character) {
  const [entries, live] = await Promise.all([readEntries(player), readLive(player, character)]);
  return { entries, live };
}

function openWindow(player, id) {
  const isListed = groups.some((ids) => ids.includes(id));
  return isListed ? Windows.open(player, id) : false;
}

module.exports = { read, openWindow };
