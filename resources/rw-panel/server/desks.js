// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { readText, demand } = require("./validate.js");

const RESOURCE = "rw-panel";
const KEY_MAX = 80;

const Locale = Core.locale(RESOURCE);
const Registry = Core.desks();

async function readDesks(player) {
  return { what: "desks", desks: await Registry.overview(player) };
}

async function hasDesks(player) {
  return (await Registry.overview(player)).length > 0;
}

async function checkDesk({ player, data }) {
  const key = demand(readText(data.key, 1, KEY_MAX), Locale.text("desks.gone"));
  demand(await Registry.read(player, key), Locale.text("desks.gone"));
  return "";
}

const DESKS = new Map([
  ["desk-open", { permission: "view", run: checkDesk, after: ({ player, data }) => Registry.open(player, data.key) }],
]);

module.exports = { DESKS, readDesks, hasDesks };
