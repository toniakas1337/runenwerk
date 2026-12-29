// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const { introduce: settings } = require("./config.js");
const { Locale, refuse, refuseCount, inform } = require("./base.js");
const Care = require("./care.js");
const Company = require("./company.js");
const Kinds = require("./kinds.js");
const Names = require("./names.js");
const Near = require("./near.js");
const Pets = require("./pets.js");

const introduced = new Map();

function demand(character) {
  return Pets.of(character.id) ?? refuse("noPet");
}

function call(player, character) {
  const { name } = demand(character);
  Pets.change(character.id, { isOut: true });
  if (Care.isStarving(Pets.of(character.id))) refuse("care.starving", { name });
}

function dismiss(player, character) {
  demand(character);
  Pets.change(character.id, { isOut: false });
}

function setPlace(player, character, { place }) {
  const pet = demand(character);
  if (!Kinds.get(pet.kind)?.places.includes(place)) refuse("failed");
  if (pet.place !== place) Pets.change(character.id, { place });
}

function wait(player, character) {
  const { name } = demand(character);
  if (!Company.toggleWaiting(character.id)) refuse("notHere", { name });
}

function feed(player, character, { item }) {
  return Care.feed(player, character, item);
}

async function rename(player, character, { name: wanted }) {
  const pet = demand(character);
  const name = Names.read(wanted);
  if (name === pet.name) refuse("name.same");
  const days = Names.daysLeft(pet);
  if (days > 0) refuseCount("name.wait", days);
  await Pets.rename(pet, name, Date.now());
  return Locale.text("name.changed", { name });
}

function introduce(player, character) {
  const pet = demand(character);
  if (!Company.isShown(character.id)) refuse("notHere", { name: pet.name });
  const now = Date.now();
  for (const [id, until] of introduced) if (until <= now) introduced.delete(id);
  if (introduced.has(character.id)) refuse("introduce.pause");
  const audience = Near.around(player, character.id, settings.distance);
  if (!audience.length) refuse("introduce.nobody");
  introduced.set(character.id, now + settings.pauseMs);
  const text = Locale.text("introduce.text", { owner: character.name, name: pet.name, animal: Kinds.get(pet.kind)?.phrase ?? pet.kind });
  for (const other of audience) inform(other.player, text);
  return Locale.text("introduce.done", { name: pet.name });
}

module.exports = { call, dismiss, setPlace, wait, feed, rename, introduce };
