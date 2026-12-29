// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { DAY_MS, talk } = require("./config.js");
const { Locale, report, inform } = require("./base.js");
const Echoes = require("./echoes.js");
const Memory = require("./memory.js");
const People = require("./people.js");
const Place = require("./place.js");
const Talk = require("./talk.js");

const Characters = Core.service("characters");

const TICK_MS = 3000;

const lingering = new Map();
let onHeard = () => {};
let timer = null;

function hasPatience(known) {
  const now = Date.now();
  const today = [...known.values()].map(({ heardAt }) => heardAt).filter((at) => at > now - DAY_MS);
  return today.length < talk.heardPerDay && today.every((at) => at <= now - talk.pauseMs);
}

function linger(characterId, echoes) {
  const before = lingering.get(characterId) ?? new Map();
  const now = Date.now();
  const since = new Map(echoes.map(({ textId }) => [textId, before.get(textId) ?? now]));
  lingering.set(characterId, since);
  return echoes.filter(({ textId }) => now - since.get(textId) >= talk.lingerMs);
}

async function hear(player, character, echo) {
  const text = await Talk.hear(character.id, echo);
  if (!Characters.isActive(player, character.id)) return;
  inform(player, Locale.text("talk.heard", { text }), undefined, Locale.text("talk.heardTitle"));
  onHeard(player);
}

function listen({ player, character }, live) {
  const known = character ? Memory.of(character.id) : null;
  const here = known ? Place.locate(player) : null;
  const unknown = here ? Echoes.around(here, live).filter(({ textId }) => !known.has(textId)) : [];
  if (!unknown.length || !People.canListen(player, character.id)) {
    if (character) lingering.delete(character.id);
    return;
  }
  const ready = linger(character.id, unknown);
  if (!ready.length || !hasPatience(known)) return;
  const clearest = ready.reduce((best, echo) => (echo.loss < best.loss ? echo : best));
  hear(player, character, clearest).catch(report);
}

function tick() {
  const live = Echoes.live();
  if (!live.length) {
    lingering.clear();
    return;
  }
  for (const session of Characters.sessions()) {
    try {
      listen(session, live);
    } catch (err) {
      report(err);
    }
  }
}

function setUp(run) {
  onHeard = run;
  timer = setInterval(tick, TICK_MS);
}

module.exports = { setUp, stop: () => clearInterval(timer), forget: (characterId) => lingering.delete(characterId) };
