// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { CM_PER_METRE, fame, staff } = require("./config.js");
const Detention = require("./detention.js");
const Goods = require("./goods.js");
const People = require("./people.js");
const Place = require("./place.js");
const Records = require("./records.js");
const Reputation = require("./reputation.js");
const Shop = require("./shop.js");
const Spots = require("./spots.js");
const Traps = require("./traps.js");

const Characters = Core.service("characters");

function describeEntry(entry) {
  return { ...entry, good: Goods.get(entry.good)?.name ?? "", role: entry.role ? People.roleName(entry.role) : "" };
}

async function readFame(characterId) {
  const rows = await Records.notorious();
  const known = fame.showsNames ? await Characters.names(rows.map((row) => row.characterId)) : [];
  const names = new Map(known.map(({ id, name }) => [Number(id), name]));
  return rows
    .map((row) => ({ name: names.get(row.characterId) ?? "", rank: Reputation.describe(row.fame).number, isSelf: row.characterId === characterId }))
    .filter((row) => row.name || !fame.showsNames);
}

async function book(player, character) {
  const [summary, entries, bag, notorious] = await Promise.all([
    Records.summary(character.id),
    Records.ofCharacter(character.id),
    Goods.list(player),
    readFame(character.id),
  ]);
  return {
    mode: "book",
    name: character.name,
    house: People.get(character.id)?.house ?? null,
    rank: Reputation.describe(summary.fame),
    summary,
    entries: entries.map(describeEntry),
    bag: bag.filter((good) => good.amount > 0),
    armed: Traps.ownedBy(character.id).length,
    fame: { rows: notorious, fromRank: fame.fromRank, showsNames: fame.showsNames },
    detention: Detention.describe(character.id),
  };
}

async function shop(player) {
  const [goods, cash] = await Promise.all([Goods.list(player), Shop.cash(player)]);
  return { mode: "shop", goods, cash };
}

function office(player) {
  const here = Place.locate(player);
  return { mode: "staff", spots: Spots.list(here), traps: Traps.around(here, staff.clear).length, metres: staff.clear / CM_PER_METRE };
}

module.exports = { book, shop, office };
