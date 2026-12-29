// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const Config = require("./config.js");
const { Locale, Refusal, report, safe, refuse, isConnected, plays, send, inform, announce } = require("./base.js");
const Brew = require("./brew.js");
const Day = require("./day.js");
const Gather = require("./gather.js");
const Goods = require("./goods.js");
const Places = require("./places.js");
const Sales = require("./sales.js");
const Setup = require("./setup.js");
const Shelf = require("./shelf.js");
const Tables = require("./tables.js");
const Trade = require("./trade.js");
const Views = require("./views.js");

const Characters = Core.service("characters");
const Display = Core.service("display", ["offer"]);
const Inventory = Core.service("inventory");

const { RESOURCE } = Config;
const SERVICES = ["characters", "db", "notify", "inventory", "money", "world"];
const SATCHEL = "satchel";

const inputs = Core.limiter({ amount: 8, windowMs: 4000 });
const windows = new Map();
const busy = new Set();
let isReady = false;

function tellRefusal(player, err) {
  const isRefusal = err instanceof Refusal;
  if (!isRefusal) report(err);
  const text = isRefusal ? err.message : Locale.text("failed");
  if (windows.has(player.id)) send(player, "error", { text });
  else inform(player, text, "error");
}

async function show(player, view) {
  const character = Characters.active(player);
  if (!character) refuse("noCharacter");
  const state = await Views.read(player, character, view);
  if (!plays(player, character.id)) return;
  windows.set(player.id, view);
  send(player, "open", { ...state, locale: Locale.code, texts: Locale.table("page.") });
}

async function update(player, text) {
  const view = windows.get(player.id);
  const character = Characters.active(player);
  if (!view || !character) {
    if (text) inform(player, text, "success");
    return;
  }
  const state = await Views.read(player, character, view);
  if (windows.get(player.id) === view) send(player, "state", { ...state, text });
}

async function manage(player, run) {
  if (!(await Views.mayManage(player))) refuse("places.notAllowed");
  return run();
}

function offer(player, character, order) {
  return Trade.offer(player, character, order, (err, text) => {
    if (err) tellRefusal(player, err);
    safe(() => update(player, err ? "" : text))();
  });
}

const ACTIONS = {
  cauldron: {
    start: (player, character, order, place) => Brew.start(player, character, place, order.recipe),
    finish: (player, character, order) => Brew.finish(player, character, order),
    collect: (player, character, order, place) => Brew.collect(player, character, place),
  },
  shelf: {
    buy: (player, character, order, place) => Shelf.buy(player, character, place, order),
    sell: (player, character, order, place) => Shelf.sell(player, character, place, order),
    stock: (player, character, order, place) => Shelf.stock(player, character, place, order),
    takeBack: (player, character, order, place) => Shelf.takeBack(player, character, place, order),
  },
  satchel: {
    offer,
    set: (player, character, order) => manage(player, () => Places.set(player, order.kind)),
    remove: (player, character, order) => manage(player, () => Places.remove(order.name)),
  },
};

async function act(player, order) {
  const view = windows.get(player.id);
  const character = Characters.active(player);
  if (!view || !character) return;
  const run = Object.hasOwn(ACTIONS[view.mode], order.action) ? ACTIONS[view.mode][order.action] : null;
  if (!run) return;
  if (view.place && !Places.isAt(player, view.place)) refuse("left");
  const text = await run(player, character, order, view.place);
  if (text !== undefined) await update(player, text);
}

async function serve(player, order) {
  if (!isReady || !order || typeof order !== "object" || typeof order.action !== "string") return;
  if (busy.has(player.id) || !inputs.allow(player.id)) {
    send(player, "error", { text: Locale.text("tooFast") });
    return;
  }
  busy.add(player.id);
  try {
    await act(player, order);
  } catch (err) {
    tellRefusal(player, err);
    await update(player, "");
  } finally {
    busy.delete(player.id);
  }
}

function openView(player, view) {
  if (!isReady || !inputs.allow(player.id)) return;
  show(player, view).catch((err) => tellRefusal(player, err));
}

async function command(player, words) {
  const [what, value] = words;
  if (!what) {
    openView(player, { mode: SATCHEL });
    return;
  }
  if (!isReady || !inputs.allow(player.id)) return;
  try {
    const text = await manage(player, () => {
      if (what === "set" && value) return Places.set(player, value);
      if (what === "remove" && value) return Places.remove(value);
      if (what === "list") return Places.all().map((place) => place.name).join(", ") || Locale.text("places.none");
      return refuse("places.usage");
    });
    inform(player, text, "success");
  } catch (err) {
    tellRefusal(player, err);
  }
}

function close(player) {
  windows.delete(player.id);
  const character = Characters.active(player);
  if (character) Brew.abandon(character.id);
}

function welcome(player, character) {
  send(player, "locks", { locks: [...Config.recipes.values()].map((recipe) => recipe.wheelLock).filter(Boolean) });
  Brew.remind(player, character.id);
  return Gather.refresh(player, character.id);
}

function leave(player, character) {
  if (!player) return;
  if (character) Brew.abandon(character.id);
  Gather.forget(player);
  if (windows.delete(player.id)) send(player, "close");
}

function forget(player) {
  leave(player, null);
  if (player) inputs.forget(player.id);
}

function noteUsed(player, item, remaining) {
  const recipe = item ? Config.recipeOfItem(item.itemId ?? item.id) : null;
  const character = Characters.active(player);
  if (recipe && character) announce("used", { characterId: character.id, recipe: recipe.id, item: recipe.item, remaining });
}

function provide() {
  Core.provide(RESOURCE, "alchemy", {
    recipes: () => [...Config.recipes.values()].map(({ id, name, topic, item, needs, amount, isStrong, price, fallback }) =>
      ({ id, name, topic, item, needs: needs.map((need) => ({ ...need })), amount, isStrong, price, fallback })),
    ingredients: () => [...Config.ingredients.values()].map(({ id, name, item }) => ({ id, name, item })),
    canBrew: async (player, recipeId) => {
      const recipe = Config.recipes.get(recipeId);
      const character = Characters.active(player);
      return Boolean(recipe && character) && !Goods.obstacle(player, recipe, await Goods.knows(character.id, recipe));
    },
    stock: (item) => Shelf.total(item),
  });
}

function listGoods() {
  return [...Config.recipes.values()].map(({ item, name }) => ({ id: item, name }));
}

async function setUp() {
  Config.dropUnknown((item) => Inventory.knows(item));
  await Tables.create();
  await Promise.all([Places.load(), Brew.load(), Day.cleanUp()]);
  Places.setUp({ use: (player, place) => openView(player, { mode: place.kind, place: place.name }), change: Gather.change });
  Gather.setUp();
  Brew.setUp();
  provide();
  Setup.register();
  isReady = true;
  for (const { player, character } of Characters.sessions()) {
    if (character) await welcome(player, character).catch(report);
  }
  console.info(`[${RESOURCE}] ${Config.recipes.size} recipes, ${Config.ingredients.size} ingredients, ${Places.all().length} places`);
  await Sales.payOpen();
}

Events.onClient(`${RESOURCE}:do`, safe(serve));
Events.onClient(`${RESOURCE}:close`, safe(close));

Events.on(
  "chatCommand",
  safe((player, message, name) => {
    const typed = String(name).toLowerCase();
    if (typed !== "potions" && typed !== "alchemy") return undefined;
    const words = String(message ?? "").trim().toLowerCase().split(/\s+/).filter(Boolean);
    return command(player, words[0]?.replace(/^\//, "") === typed ? words.slice(1) : words);
  }),
);

Events.on("lootableTaken", safe((player, lootId, items) => Gather.noteTaken(player, lootId, items ?? [])));
Events.on("playerInventoryConsumed", safe(noteUsed));
Events.on(
  "rw:character:ready",
  safe(({ player, character }) => (isReady && isConnected(player) ? welcome(player, character) : undefined)),
);
Events.on("rw:character:gone", safe(({ player, character }) => leave(player, character)));
Events.on("rw:session:gone", safe(({ player }) => forget(player)));
Events.on("playerDisconnected", safe(forget));

Core.when(RESOURCE, SERVICES, setUp);
Core.when(RESOURCE, ["display"], () => Display.offer({ module: RESOURCE, name: Locale.text("views.shelf"), goods: listGoods }));

Events.on(
  "resourceStop",
  safe((name) => {
    if (name === RESOURCE) Gather.cleanUp();
  }),
);
