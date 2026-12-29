// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { RESOURCE } = require("./config.js");
const { Locale, report, plays } = require("./base.js");

const Money = Core.service("money");

const TOO_LITTLE = ["money:insufficient", "money:insufficient-cash", "INSUFFICIENT_COUNT"];

function cash(player) {
  return Money.cash(player);
}

async function take(player, amount) {
  if (!amount) return true;
  try {
    await Money.take(player, amount);
    return true;
  } catch (err) {
    if (TOO_LITTLE.includes(err?.code)) return false;
    throw err;
  }
}

async function putInPouch(player, amount) {
  try {
    await Money.give(player, amount);
    return true;
  } catch (err) {
    report(err);
    return false;
  }
}

async function give(player, characterId, amount, reference) {
  if (!amount || (plays(player, characterId) && (await putInPouch(player, amount)))) return;
  const account = await Money.account(characterId);
  await Money.credit(account.id, amount, { module: RESOURCE, memo: Locale.text("shop.memo"), reference: `${RESOURCE}:${reference}` });
}

module.exports = { cash, take, give };
