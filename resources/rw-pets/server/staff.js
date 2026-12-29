// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { RESOURCE, permissions } = require("./config.js");
const { Locale, refuse, inform } = require("./base.js");
const Kinds = require("./kinds.js");
const Names = require("./names.js");
const Pets = require("./pets.js");
const Shops = require("./shops.js");

const Characters = Core.service("characters");
const Permissions = Core.service("permissions", ["can"]);

const SEARCH_MAX = 40;

async function may(player, what) {
  return Core.has("permissions") && (await Permissions.can(player, permissions[what])) === true;
}

async function rights(player) {
  const [canShops, canNames] = await Promise.all([may(player, "shops"), may(player, "names")]);
  return { canShops, canNames };
}

async function demand(player, what) {
  if (!(await may(player, what))) refuse("staff.notAllowed");
}

async function createShop(player, character, order) {
  await demand(player, "shops");
  return Shops.create(player, order);
}

async function rename(player, character, { id, name: wanted }) {
  await demand(player, "names");
  const pet = Number.isInteger(id) ? await Pets.find(id) : null;
  if (!pet) refuse("staff.petGone");
  const name = Names.read(wanted);
  if (name === pet.name) refuse("name.same");
  const ownerId = await Pets.rename(pet, name, Date.now());
  if (ownerId) inform(Characters.playerOf(ownerId), Locale.text("name.byStaff", { old: pet.name, name }), "warning");
  console.info(`[${RESOURCE}] Pet ${pet.id} of character ${pet.characterId} renamed from "${pet.name}" to "${name}" by account ${player.accountId}`);
  return Locale.text("name.changed", { name });
}

function readSearch({ text }) {
  return typeof text === "string" ? text.trim().slice(0, SEARCH_MAX) : "";
}

async function animals(search) {
  const pets = await Pets.list(search);
  const owners = new Map((await Characters.names([...new Set(pets.map(({ characterId }) => characterId))])).map(({ id, name }) => [id, name]));
  return pets.map(({ id, name, kind, characterId }) => ({ id, name, kind: Kinds.get(kind)?.name ?? kind, owner: owners.get(characterId) ?? "" }));
}

module.exports = { may, rights, demand, createShop, rename, readSearch, animals };
