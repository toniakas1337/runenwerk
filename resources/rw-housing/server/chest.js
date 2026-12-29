// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { door, chest: settings } = require("./config.js");
const { Locale, refuse, plays, wholeAmount, locate, distance } = require("./base.js");
const { inTurn } = require("./turns.js");
const Inside = require("./inside.js");
const Items = require("./items.js");
const Lodgings = require("./lodgings.js");
const Log = require("./log.js");
const Rooms = require("./rooms.js");
const Stored = require("./stored.js");
const Tenancies = require("./tenancies.js");

const Db = Core.service("db");

const STEP_ASIDE = 2;
const RELEASE_MS = 15000;

async function list(tenancyId) {
  const rows = await Db.query("SELECT id, item, amount FROM rw_housing_item WHERE tenancy_id = ? AND amount > 0 ORDER BY id", [tenancyId]);
  return rows.map((row) => ({ id: Number(row.id), item: String(row.item), amount: Number(row.amount) }));
}

function demand(player, character) {
  const entry = Inside.of(player);
  if (!entry || entry.isMoving || entry.mustLeave) refuse("chest.left");
  const tenancy = Tenancies.of(entry.lodgingId);
  if (!tenancy || !Tenancies.mayUseChest(character.id, tenancy)) refuse("chest.locked");
  const lodging = Lodgings.demand(entry.lodgingId);
  if (distance(locate(player), Rooms.demand(lodging.roomId).chest) > door.reach * STEP_ASIDE) refuse("chest.left");
  return { tenancy, lodging };
}

function atChest(player, character, run) {
  const { tenancy } = demand(player, character);
  return inTurn(`chest:${tenancy.id}`, () => {
    const latest = demand(player, character);
    if (latest.tenancy.id !== tenancy.id) refuse("chest.locked");
    return run(latest);
  });
}

async function handBack(player, characterId, item, amount) {
  if (plays(player, characterId) && (await Items.give(player, item, amount))) return;
  await Stored.keep(characterId, item, amount);
}

async function checkSpace(goods, item, amount, { pieces }) {
  if (!goods.some((row) => row.item === item) && goods.length >= settings.maxKinds) refuse("chest.tooManyKinds", { max: settings.maxKinds });
  const free = pieces - goods.reduce((sum, row) => sum + row.amount, 0);
  if (amount > free) refuse(free > 0 ? "chest.tooMuch" : "chest.full", { free });
}

function put(player, character, order) {
  return atChest(player, character, async ({ tenancy, lodging }) => {
    const info = (typeof order.item === "string" && !Items.isBlocked(order.item) && Items.describe(order.item)) || refuse("chest.notThis");
    const { item, name } = info;
    const amount = wholeAmount(order.amount, await Items.count(player, item), "chest.notSoMany", { name });
    await checkSpace(await list(tenancy.id), item, amount, lodging.kind);
    if (!plays(player, character.id) || !(await Items.take(player, item, amount))) refuse("chest.notSoMany", { name });
    try {
      await Db.query(
        `INSERT INTO rw_housing_item (tenancy_id, character_id, item, amount) VALUES (?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE amount = amount + VALUES(amount)`,
        [tenancy.id, tenancy.characterId, item, amount],
      );
    } catch (err) {
      await handBack(player, character.id, item, amount);
      throw err;
    }
    await Log.write(lodging.id, character.id, "put", `${amount} × ${name}`);
    return Locale.text("chest.stowed", { amount, name });
  });
}

function take(player, character, { id, amount: wanted }) {
  return atChest(player, character, async ({ tenancy, lodging }) => {
    const row = (await list(tenancy.id)).find((entry) => entry.id === id) ?? refuse("chest.gone");
    const name = Items.nameOf(row.item);
    const amount = wholeAmount(wanted, row.amount, "chest.fewer", { name });
    if ((await Items.room(player, row.item)) < amount) refuse("chest.noRoom");
    const claim = await Db.query("UPDATE rw_housing_item SET amount = amount - ? WHERE id = ? AND tenancy_id = ? AND amount >= ?", [amount, id, tenancy.id, amount]);
    if (claim.affectedRows !== 1) refuse("chest.gone");
    if (!plays(player, character.id) || !(await Items.give(player, row.item, amount))) {
      await Db.query("UPDATE rw_housing_item SET amount = amount + ? WHERE id = ?", [amount, id]);
      refuse("chest.noRoom");
    }
    await Db.query("DELETE FROM rw_housing_item WHERE id = ? AND amount = 0", [id]);
    await Log.write(lodging.id, character.id, "take", `${amount} × ${name}`);
    return Locale.text("chest.taken", { amount, name });
  });
}

async function release(tenancyId) {
  let timer = null;
  const tooLate = new Promise((resolve, reject) => {
    timer = setTimeout(() => reject(new Error(`The chest of tenancy ${tenancyId} is still busy, its goods are released later`)), RELEASE_MS);
  });
  const released = inTurn(`chest:${tenancyId}`, async () => {
    const result = await Db.query("UPDATE rw_housing_item SET tenancy_id = NULL WHERE tenancy_id = ? AND amount > 0", [tenancyId]);
    return result.affectedRows > 0;
  });
  try {
    return await Promise.race([released, tooLate]);
  } finally {
    clearTimeout(timer);
  }
}

function repair() {
  return Db.query(
    `UPDATE rw_housing_item i JOIN rw_housing_tenancy t ON t.id = i.tenancy_id
     SET i.tenancy_id = NULL WHERE t.ended_at IS NOT NULL`,
  );
}

module.exports = { list, demand, put, take, release, repair };
