// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { RESOURCE } = require("./config.js");
const { Locale, report, refuse, plays, wholeAmount } = require("./base.js");
const { inTurn } = require("./turns.js");
const Inside = require("./inside.js");
const Items = require("./items.js");
const Lodgings = require("./lodgings.js");

const Db = Core.service("db");

async function keep(characterId, item, amount) {
  try {
    await Db.query("INSERT INTO rw_housing_item (tenancy_id, character_id, item, amount) VALUES (NULL, ?, ?, ?)", [characterId, item, amount]);
  } catch (err) {
    console.error(`[${RESOURCE}] Lost for character ${characterId}: ${amount} x ${item} could not be handed back and could not be stored`);
    report(err);
  }
}

async function list(characterId) {
  const rows = await Db.query("SELECT id, item, amount FROM rw_housing_item WHERE character_id = ? AND tenancy_id IS NULL AND amount > 0 ORDER BY id", [characterId]);
  return rows.map((row) => ({ id: Number(row.id), item: String(row.item), amount: Number(row.amount) }));
}

function canFetch(player) {
  return Boolean(Inside.of(player)) || Lodgings.isAtAny(player) || !Lodgings.all().length;
}

function fetch(player, character, { id, amount: wanted }) {
  return inTurn(`stored:${character.id}`, async () => {
    if (!canFetch(player)) refuse("stored.notHere");
    const row = (await list(character.id)).find((entry) => entry.id === id) ?? refuse("stored.gone");
    const name = Items.nameOf(row.item);
    const amount = wholeAmount(wanted, row.amount, "chest.fewer", { name });
    if ((await Items.room(player, row.item)) < amount) refuse("chest.noRoom");
    const claim = await Db.query("UPDATE rw_housing_item SET amount = amount - ? WHERE id = ? AND tenancy_id IS NULL AND amount >= ?", [amount, id, amount]);
    if (claim.affectedRows !== 1) refuse("stored.gone");
    if (!plays(player, character.id) || !(await Items.give(player, row.item, amount))) {
      await Db.query("UPDATE rw_housing_item SET amount = amount + ? WHERE id = ?", [amount, id]);
      refuse("chest.noRoom");
    }
    await Db.query("DELETE FROM rw_housing_item WHERE id = ? AND amount = 0", [id]);
    return Locale.text("stored.fetched", { amount, name });
  });
}

module.exports = { keep, list, canFetch, fetch };
