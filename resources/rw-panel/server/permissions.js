// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { Refusal } = require("./validate.js");

const Characters = Core.service("characters");
const Permissions = Core.service("permissions");

const RESOURCE = "rw-panel";
const ON_SELF = new Set(["heal", "house", "job", "prefect", "money", "needs", "knock-out", "item", "chief", "year", "topic", "teaching"]);
const ON_ANYONE = new Set(["go-to", "heal"]);
const WINDOW_MS = 10000;

const Locale = Core.locale(RESOURCE);
const queryLimit = Core.limiter({ amount: 30, windowMs: WINDOW_MS });
const actionLimit = Core.limiter({ amount: 10, windowMs: WINDOW_MS });

function limitKey(player) {
  return String(player.accountId || player.id);
}

function outranks(own, other) {
  return other.every((permission) => own.includes(permission)) && own.length > other.length;
}

function isAllowed(action, own, other, isSelf) {
  if (isSelf) return ON_SELF.has(action);
  return ON_ANYONE.has(action) || outranks(own, other);
}

async function findTarget(player, number, action) {
  const target = Number.isInteger(number) ? Characters.byNumber(number) : null;
  if (!target || !Characters.session(target)) throw new Refusal(Locale.text("error.notFound"));
  const isSelf = target.id === player.id;
  const [own, other] = await Promise.all([Permissions.of(player), Permissions.of(target)]);
  if (isAllowed(action, own, other, isSelf)) return target;
  throw new Refusal(Locale.text(isSelf ? "error.self" : "error.outranked"));
}

module.exports = { Permissions, queryLimit, actionLimit, limitKey, isAllowed, findTarget };
