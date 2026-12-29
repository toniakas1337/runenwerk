// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { RESOURCE } = require("./config.js");
const Counters = require("./counters.js");

const Characters = Core.service("characters");

async function isServed(counter) {
  const present = Characters.sessions().filter(({ player, character }) => character && player.isVisible?.() !== false && Counters.isAt(player, counter.id));
  const answers = await Promise.all(present.map(({ player, character }) => Counters.isKeeper(player, character.id, counter)));
  return answers.includes(true);
}

async function list() {
  const counters = Counters.all();
  const [owners, served] = await Promise.all([Counters.ownerNames(counters), Promise.all(counters.map(isServed))]);
  return counters.map(({ id, title, place }, index) => ({ id, name: title, note: owners.get(id), place, live: served[index] ? "served" : "" }));
}

function register() {
  Core.registerSight(RESOURCE, { id: "counter", kind: "shop", list });
}

module.exports = { register };
