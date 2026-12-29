// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { noise } = require("./config.js");
const { Locale, report, inform, announce, locate, distance } = require("./base.js");

const Characters = Core.service("characters");
const Curfew = Core.service("curfew", ["isCatcher"]);
const Groups = Core.service("groups", ["of"]);
const Jobs = Core.service("jobs", ["onDuty"]);

const toldAt = new Map();

function hears(place, player) {
  const here = locate(player);
  return Boolean(here) && distance(place, here) <= noise.radius && Math.abs(place.z - here.z) <= noise.height;
}

async function isCatcher(player) {
  if (Core.has("curfew")) return Curfew.isCatcher(player) === true;
  if (Core.has("jobs") && noise.jobs.some((job) => Jobs.onDuty(player, job))) return true;
  return Core.has("groups") && (await Groups.of(player)).some((row) => noise.groups.includes(row.group));
}

async function tellIfCatcher(player) {
  if (await isCatcher(player)) inform(player, Locale.text("noise.hint"), "warning");
}

function tellCatchers(shelfId, players) {
  if (!noise.tellsCatchers || Date.now() - (toldAt.get(shelfId) ?? 0) < noise.pauseMs) return;
  toldAt.set(shelfId, Date.now());
  for (const player of players) tellIfCatcher(player).catch(report);
}

function make(player, shelf) {
  const place = locate(player);
  const others = Characters.sessions()
    .filter((session) => session.character && session.player.id !== player.id)
    .map((session) => session.player);
  const near = place ? others.filter((other) => hears(place, other)) : [];
  for (const other of near) inform(other, Locale.text("noise.near"));
  tellCatchers(shelf.id, others.filter((other) => !near.includes(other)));
  announce("noise", { shelfId: shelf.id, area: shelf.place.area, heardBy: near.length });
}

module.exports = { make };
