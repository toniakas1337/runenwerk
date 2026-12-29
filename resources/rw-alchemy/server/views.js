// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const Config = require("./config.js");
const { Locale } = require("./base.js");
const Brew = require("./brew.js");
const Day = require("./day.js");
const Goods = require("./goods.js");
const Places = require("./places.js");
const Shelf = require("./shelf.js");
const Trade = require("./trade.js");

const Money = Core.service("money");
const Permissions = Core.service("permissions", ["can"]);

async function mayManage(player) {
  return Core.has("permissions") && Boolean(await Permissions.can(player, Config.permission));
}

async function recipesFor(player, character) {
  const isKnown = await Goods.learned(character.id);
  return [...Config.recipes.values()].map((recipe) => ({
    id: recipe.id,
    name: recipe.name,
    color: recipe.color,
    amount: recipe.amount,
    seconds: Math.round(recipe.brewMs / 1000),
    isStrong: recipe.isStrong,
    isKnown: isKnown(recipe),
    obstacle: Goods.obstacle(player, recipe, isKnown(recipe)),
    needs: Goods.needsOf(recipe).map(({ name, item, amount }) => ({ name, amount, held: Goods.count(player, item) })),
  }));
}

function potionsOf(player) {
  return [...Config.recipes.values()]
    .map((recipe) => ({
      id: recipe.id,
      name: recipe.name,
      color: recipe.color,
      count: Goods.count(player, recipe.item),
      price: recipe.price,
      fallback: recipe.fallback,
    }))
    .filter((potion) => potion.count > 0);
}

function ingredientsOf(player) {
  return [...Config.ingredients.values()].map(({ id, name, item }) => ({ id, name, count: Goods.count(player, item) }));
}

async function cauldron(player, character, place) {
  return { recipes: await recipesFor(player, character), brew: Brew.describe(character.id, place) };
}

async function shelf(player, character, place) {
  const [goods, day, cash] = await Promise.all([Shelf.list(place, character.id), Day.read(character.id), Money.cash(player)]);
  return {
    goods,
    cash,
    potions: potionsOf(player),
    maySell: Trade.maySell(player),
    maxPrice: Config.trade.maxPrice,
    today: day.sold,
    perDay: Config.trade.shopPerDay,
  };
}

async function satchel(player, character) {
  const [recipes, day, cash, isStaff] = await Promise.all([
    recipesFor(player, character),
    Day.read(character.id),
    Money.cash(player),
    mayManage(player),
  ]);
  return {
    recipes,
    cash,
    ingredients: ingredientsOf(player),
    potions: potionsOf(player),
    near: Trade.near(player, character.id),
    maySell: Trade.maySell(player),
    maxPrice: Config.trade.maxPrice,
    today: day.gathered,
    perDay: Config.gathering.perDay,
    isStaff,
    places: isStaff ? Places.list() : [],
    kinds: isStaff ? Places.kinds().map((id) => ({ id, name: Places.kindName(id) })) : [],
  };
}

const VIEWS = { cauldron, shelf, satchel };

async function read(player, character, { mode, place }) {
  return { mode, title: Locale.text(`views.${mode}`), ...(await VIEWS[mode](player, character, place)) };
}

module.exports = { mayManage, read };
