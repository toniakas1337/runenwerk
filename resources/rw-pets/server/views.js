// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const { gift, name: nameSettings, care } = require("./config.js");
const { Locale, refuse } = require("./base.js");
const Care = require("./care.js");
const Company = require("./company.js");
const Kinds = require("./kinds.js");
const Names = require("./names.js");
const Near = require("./near.js");
const Pets = require("./pets.js");
const Purse = require("./purse.js");
const Shops = require("./shops.js");
const Staff = require("./staff.js");
const { TREATS_MAX, refundFor } = require("./trade.js");

const NAME = { min: nameSettings.min, max: nameSettings.max, renameDays: nameSettings.renameDays };

function describe(pet) {
  const kind = Kinds.get(pet.kind);
  return {
    kind: pet.kind,
    kindName: kind?.name ?? pet.kind,
    name: pet.name,
    isOut: pet.isOut,
    state: Company.stateOf(pet.characterId),
    mood: Care.moodOf(pet),
    satiety: Math.round(pet.satiety),
    place: pet.place,
    places: kind?.places ?? [],
    renameIn: Names.daysLeft(pet),
  };
}

async function home(player, character) {
  const animals = Near.animals(player, character.id);
  const food = Pets.of(character.id) ? await Care.carried(player) : [];
  const pet = Pets.of(character.id);
  return {
    pet: pet ? describe(pet) : null,
    food,
    animals,
    people: pet ? Near.people(player, character.id).map(({ id, name }) => ({ id, name })) : [],
    metres: gift.metres,
    name: NAME,
  };
}

async function shop(player, character, { shopId }) {
  const cash = await Purse.cash(player);
  const { title } = Shops.get(shopId) ?? refuse("shops.gone");
  const pet = Pets.of(character.id);
  return {
    title,
    cash,
    pet: pet ? { ...describe(pet), refund: refundFor(pet) } : null,
    kinds: Kinds.all().map(({ id, name, text, price, looks }) => ({ id, name, text, price, looks })),
    treat: { name: Locale.text("treat.name"), price: care.treatPrice, max: TREATS_MAX },
    name: NAME,
  };
}

async function staff(player, character, { search = "" }) {
  const rights = await Staff.rights(player);
  if (!rights.canShops && !rights.canNames) refuse("staff.notAllowed");
  return {
    ...rights,
    shops: rights.canShops ? Shops.all().map(({ id, title, place }) => ({ id, title, area: place.area })) : [],
    animals: rights.canNames ? await Staff.animals(search) : [],
    search,
    name: NAME,
  };
}

const VIEWS = { home, shop, staff };

async function read(player, character, view) {
  return { mode: view.mode, ...(await VIEWS[view.mode](player, character, view)) };
}

module.exports = { read, codes: () => ({ locale: Locale.code, texts: Locale.table("page.") }) };
