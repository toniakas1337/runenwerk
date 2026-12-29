// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const Characters = Core.service("characters");
const Notify = Core.service("notify");
const Config = require("./config.js");

const { RESOURCE } = Config;
const Locale = Core.locale(RESOURCE);
const paper = { name: Config.name || Locale.text("paper.name"), motto: Config.motto || Locale.text("paper.motto") };

class Refusal extends Error {}

function report(err) {
  console.error(`[${RESOURCE}] ${err?.stack ?? err}`);
}

function safe(run) {
  return (...values) => {
    try {
      const pass = run(...values);
      if (typeof pass?.catch === "function") pass.catch(report);
    } catch (err) {
      report(err);
    }
  };
}

function refuse(key, values) {
  throw new Refusal(Locale.text(key, values));
}

function refuseCount(key, count, values) {
  throw new Refusal(Locale.plural(key, count, values));
}

function isConnected(player) {
  return Boolean(player) && player.connected !== false;
}

function plays(player, characterId) {
  return isConnected(player) && Characters.isActive(player, characterId);
}

function send(player, name, data = {}) {
  if (isConnected(player)) player.emit(`${RESOURCE}:${name}`, JSON.stringify(data));
}

function inform(player, text, kind) {
  if (!text || !isConnected(player)) return;
  try {
    Notify.info(player, { title: paper.name, text, kind });
  } catch (err) {
    report(err);
  }
}

function tell(characterId, text, kind) {
  inform(Characters.playerOf(characterId), text, kind);
}

function announce(what, data) {
  safe(() => Events.emit(`rw:paper:${what}`, data))();
}

async function namesOf(ids) {
  const known = await Characters.names([...new Set(ids.filter(Boolean))]);
  const names = new Map(known.map(({ id, name }) => [id, name]));
  return (id) => names.get(id) ?? Locale.text("unknownName");
}

module.exports = { Locale, paper, Refusal, report, safe, refuse, refuseCount, isConnected, plays, send, inform, tell, announce, namesOf };
