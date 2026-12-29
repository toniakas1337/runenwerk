// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { RESOURCE } = require("./config.js");
const { Locale, refuse, inform } = require("./base.js");
const Inside = require("./inside.js");
const Lodgings = require("./lodgings.js");
const Log = require("./log.js");
const Near = require("./near.js");
const Tenancies = require("./tenancies.js");

const Characters = Core.service("characters");
const Db = Core.service("db");

function demandOwn(character, lodgingId) {
  const tenancy = Tenancies.of(lodgingId);
  if (tenancy?.characterId !== character.id) refuse("lease.gone");
  return tenancy;
}

async function nameOf(characterId) {
  const [row] = await Characters.names([characterId]);
  return row?.name ?? Locale.text("unknown");
}

async function give(player, character, { id, to }) {
  const tenancy = demandOwn(character, id);
  const lodging = Lodgings.demand(id);
  const taker = Near.people(player, character.id).find((person) => person.character.id === to) ?? refuse("keys.notNear");
  const { name } = taker.character;
  if (Tenancies.keyOf(tenancy, to)) refuse("keys.has", { name });
  if (tenancy.keys.length >= lodging.kind.keys) refuse("keys.tooMany", { max: lodging.kind.keys });
  await Db.query("INSERT INTO rw_housing_key (tenancy_id, character_id, can_chest, given_at) VALUES (?, ?, 0, ?)", [tenancy.id, to, Date.now()]);
  const latest = Tenancies.current(tenancy) ?? refuse("lease.gone");
  Tenancies.change(latest, { keys: [...latest.keys, { characterId: to, canChest: false }] });
  await Log.write(id, character.id, "keyGiven", name);
  inform(taker.player, Locale.text("keys.received", { name: character.name, title: lodging.title }), "success");
  return Locale.text("keys.given", { name });
}

async function cut(tenancy, characterId) {
  await Db.query("DELETE FROM rw_housing_key WHERE tenancy_id = ? AND character_id = ?", [tenancy.id, characterId]);
  const latest = Tenancies.current(tenancy);
  if (latest) Tenancies.change(latest, { keys: latest.keys.filter((key) => key.characterId !== characterId) });
  Inside.dismiss(tenancy.lodgingId, characterId);
}

async function take(player, character, { id, from }) {
  const tenancy = demandOwn(character, id);
  if (!Tenancies.keyOf(tenancy, from)) refuse("keys.gone");
  const name = await nameOf(from);
  await cut(tenancy, from);
  await Log.write(id, character.id, "keyTaken", name);
  inform(Characters.playerOf(from), Locale.text("keys.lost", { name: character.name, title: tenancy.title }), "warning");
  return Locale.text("keys.taken", { name });
}

async function handBack(player, character, { id }) {
  const tenancy = Tenancies.of(id);
  if (!tenancy || !Tenancies.keyOf(tenancy, character.id)) refuse("keys.gone");
  await cut(tenancy, character.id);
  await Log.write(id, character.id, "keyReturned", "");
  inform(Characters.playerOf(tenancy.characterId), Locale.text("keys.returned", { name: character.name, title: tenancy.title }));
  return Locale.text("keys.handedBack", { title: tenancy.title });
}

async function allowChest(player, character, { id, to, isAllowed }) {
  const tenancy = demandOwn(character, id);
  if (!Tenancies.keyOf(tenancy, to)) refuse("keys.gone");
  const canChest = isAllowed === true;
  const name = await nameOf(to);
  await Db.query("UPDATE rw_housing_key SET can_chest = ? WHERE tenancy_id = ? AND character_id = ?", [canChest ? 1 : 0, tenancy.id, to]);
  const latest = Tenancies.current(tenancy) ?? refuse("lease.gone");
  Tenancies.change(latest, { keys: latest.keys.map((key) => (key.characterId === to ? { ...key, canChest } : key)) });
  await Log.write(id, character.id, canChest ? "chestOpened" : "chestClosed", name);
  console.info(`[${RESOURCE}] Tenancy ${tenancy.id}: character ${to} ${canChest ? "may" : "may no longer"} use the chest`);
  return Locale.text(canChest ? "keys.chestOn" : "keys.chestOff", { name });
}

module.exports = { demandOwn, give, take, handBack, allowChest };
