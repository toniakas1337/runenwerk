// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { brewing, recipes } = require("./config.js");
const { Locale, report, safe, refuse, plays, send, inform, announce, playClip, stopClip } = require("./base.js");
const Goods = require("./goods.js");
const Places = require("./places.js");
const Stirring = require("./stirring.js");

const Db = Core.service("db");
const Characters = Core.service("characters");

const GRACE_MS = 15000;
const TICK_MS = 5000;

const brews = new Map();
const stirs = new Map();
let nextStir = 1;

async function load() {
  const rows = await Db.query("SELECT character_id, cauldron, recipe, amount, quality, ready_at FROM rw_alchemy_brew");
  for (const row of rows) {
    const readyAt = Number(row.ready_at);
    brews.set(Number(row.character_id), {
      cauldron: String(row.cauldron),
      recipe: String(row.recipe),
      amount: Number(row.amount),
      quality: String(row.quality),
      readyAt,
      isTold: readyAt <= Date.now(),
    });
  }
}

function save(characterId, brew) {
  return Db.query("INSERT INTO rw_alchemy_brew (character_id, cauldron, recipe, amount, quality, ready_at) VALUES (?, ?, ?, ?, ?, ?)", [
    characterId, brew.cauldron, brew.recipe, brew.amount, brew.quality, brew.readyAt,
  ]);
}

function isHere(brew, cauldron) {
  return brew.cauldron === cauldron || !Places.has(brew.cauldron);
}

function describe(characterId, cauldron) {
  const brew = brews.get(characterId);
  if (!brew) return null;
  const recipe = recipes.get(brew.recipe);
  return {
    name: recipe?.name ?? brew.recipe,
    recipe: brew.recipe,
    color: recipe?.color,
    amount: brew.amount,
    total: recipe?.brewMs ?? 1,
    left: Math.max(0, brew.readyAt - Date.now()),
    isHere: isHere(brew, cauldron),
  };
}

async function start(player, character, cauldron, recipeId) {
  const recipe = Goods.recipe(recipeId);
  if (brews.has(character.id)) refuse("brew.running");
  if (stirs.has(character.id)) refuse("busy");
  const obstacle = Goods.obstacle(player, recipe, await Goods.knows(character.id, recipe));
  if (obstacle) refuse("brew.refused", { reason: obstacle });
  if (stirs.has(character.id)) refuse("busy");
  const stir = { id: nextStir, player, recipe, cauldron, marks: Stirring.drawMarks(), startedAt: 0, timer: null };
  nextStir += 1;
  stirs.set(character.id, stir);
  try {
    if (!(await Goods.takeNeeds(player, recipe))) refuse("brew.refused", { reason: Locale.text("brew.missing") });
  } catch (err) {
    stirs.delete(character.id);
    throw err;
  }
  if (stirs.get(character.id) !== stir) return;
  stir.startedAt = Date.now();
  stir.timer = setTimeout(safe(() => spoil(character.id, stir)), brewing.lapMs + GRACE_MS);
  playClip(player, brewing.clip);
  send(player, "stir", { id: stir.id, recipe: recipe.id, marks: stir.marks, window: brewing.window, lapMs: brewing.lapMs });
}

function close(characterId, stir) {
  clearTimeout(stir.timer);
  stirs.delete(characterId);
  stopClip(stir.player, brewing.clip);
}

function spoil(characterId, stir) {
  if (stirs.get(characterId) !== stir) return;
  close(characterId, stir);
  announce("spoiled", { characterId, recipe: stir.recipe.id });
  send(stir.player, "spoiled", { text: Locale.text("brew.spoiled") });
}

async function finish(player, character, { id, presses }) {
  const stir = stirs.get(character.id);
  if (!stir || stir.id !== id) refuse("brew.noStir");
  const quality = Stirring.judge(stir, presses);
  if (quality === "spoiled") {
    spoil(character.id, stir);
    return "";
  }
  close(character.id, stir);
  const { recipe, cauldron } = stir;
  const amount = recipe.amount + (quality === "perfect" ? brewing.bonus : 0);
  const brew = { cauldron, recipe: recipe.id, amount, quality, readyAt: Date.now() + recipe.brewMs, isTold: false };
  brews.set(character.id, brew);
  try {
    await save(character.id, brew);
  } catch (err) {
    brews.delete(character.id);
    await Goods.returnNeeds(player, recipe).catch(report);
    throw err;
  }
  return Locale.text(`brew.${quality}`);
}

async function collect(player, character, cauldron) {
  const brew = brews.get(character.id);
  if (!brew) refuse("brew.nothing");
  if (!isHere(brew, cauldron)) refuse("brew.elsewhere");
  if (brew.readyAt > Date.now()) refuse("brew.notReady");
  const recipe = Goods.recipe(brew.recipe);
  if (!Goods.hasRoom(player, recipe, brew.amount)) refuse("brew.noRoom", { name: recipe.name });
  brews.delete(character.id);
  try {
    await Db.query("DELETE FROM rw_alchemy_brew WHERE character_id = ?", [character.id]);
  } catch (err) {
    brews.set(character.id, brew);
    throw err;
  }
  if (!(await Goods.give(player, recipe.item, brew.amount))) {
    brews.set(character.id, brew);
    await save(character.id, brew);
    refuse("brew.noRoom", { name: recipe.name });
  }
  announce("brewed", { characterId: character.id, recipe: recipe.id, item: recipe.item, amount: brew.amount, quality: brew.quality });
  return Locale.plural("brew.collected", brew.amount, { name: recipe.name });
}

function abandon(characterId) {
  const stir = stirs.get(characterId);
  if (stir) spoil(characterId, stir);
}

function tick() {
  for (const [characterId, brew] of brews) {
    if (brew.isTold || brew.readyAt > Date.now()) continue;
    const player = Characters.playerOf(characterId);
    if (!plays(player, characterId)) continue;
    brew.isTold = true;
    inform(player, Locale.text("brew.ready", { name: recipes.get(brew.recipe)?.name ?? brew.recipe }), "success");
  }
}

function remind(player, characterId) {
  const brew = brews.get(characterId);
  if (brew?.isTold) inform(player, Locale.text("brew.ready", { name: recipes.get(brew.recipe)?.name ?? brew.recipe }), "success");
}

function setUp() {
  setInterval(safe(tick), TICK_MS);
}

module.exports = { load, setUp, describe, start, finish, collect, abandon, remind };
