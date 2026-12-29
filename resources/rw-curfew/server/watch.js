// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { announces, hint } = require("./config.js");
const { Locale, logError, send, announce, run } = require("./base.js");
const Bounds = require("./bounds.js");
const Clock = require("./clock.js");
const People = require("./people.js");
const Place = require("./place.js");

const Characters = Core.service("characters");

const HINTS = 3;

const told = new Set();
const sent = new Map();
const hinted = new Map();
const spared = new Map();
let current = { isOn: false, since: 0 };

function active() {
  return Characters.sessions()
    .filter((session) => session.character)
    .map(({ player, character }) => ({ player, character, person: People.get(character.id) }));
}

function ring(player, line) {
  send(player, "rw-curfew:bell", { locale: Locale.code, texts: Locale.table("page."), ...line });
}

function audience(player, person) {
  if (People.role(player, person)) return "catcher";
  return person.isExempt ? "other" : "student";
}

function tell({ player, character, person }, isStart) {
  if (!person || told.has(character.id) || !Place.locate(player)?.isInCastle) return;
  told.add(character.id);
  if (announces) ring(player, { kind: "call", title: `bell.${isStart ? "start" : "night"}Title`, text: `bell.${isStart ? "start" : "night"}.${audience(player, person)}` });
}

function begin() {
  current = { isOn: true, since: Date.now() };
  told.clear();
  for (const [characterId, until] of spared) if (until <= current.since) spared.delete(characterId);
  announce("rw:curfew:started", { at: current.since });
  run(People.refreshAll);
}

function finish(rows) {
  current = { ...current, isOn: false };
  announce("rw:curfew:ended", { at: Date.now() });
  if (!announces) return;
  for (const { player } of rows) if (Place.locate(player)?.isInCastle) ring(player, { kind: "call", title: "bell.endTitle", text: "bell.end" });
}

function isSpared(characterId) {
  return (spared.get(characterId) ?? 0) > Date.now();
}

function passState({ player, person }) {
  const canCatch = current.isOn && Boolean(People.role(player, person));
  if (sent.get(player.id) === canCatch) return;
  sent.set(player.id, canCatch);
  send(player, "rw-curfew:rights", { canCatch });
}

function giveHint({ player, character, person }, out) {
  if ((hinted.get(character.id) ?? 0) > Date.now() || !People.role(player, person)) return;
  const here = Place.locate(player);
  if (!here || !out.some((there) => Place.isNear(here, there, hint))) return;
  hinted.set(character.id, Date.now() + hint.pause);
  ring(player, { kind: "hint", title: "", text: `bell.hint${1 + Math.floor(Math.random() * HINTS)}` });
}

function patrol(rows) {
  for (const { character } of rows) Bounds.isInClass(character.id);
  if (!hint.isOn) return;
  const out = rows
    .filter(({ player, character, person }) => !isSpared(character.id) && Bounds.isOut(player, person, current))
    .map(({ player }) => Place.locate(player))
    .filter(Boolean);
  if (out.length) for (const row of rows) giveHint(row, out);
}

function each(rows, task) {
  for (const row of rows) {
    try {
      task(row);
    } catch (err) {
      logError(err);
    }
  }
}

function tick() {
  const isNow = Clock.isCurfew();
  const isStart = isNow && !current.isOn;
  const rows = active();
  if (isStart) begin();
  if (!isNow && current.isOn) finish(rows);
  each(rows, passState);
  if (!current.isOn) return;
  each(rows, (row) => tell(row, isStart));
  patrol(rows);
}

function setUp() {
  current = { isOn: Clock.isCurfew(), since: Clock.lastStart() };
}

function forget(characterId) {
  told.delete(characterId);
  hinted.delete(characterId);
}

module.exports = {
  setUp,
  tick,
  forget,
  isSpared,
  spare: (characterId, until) => spared.set(characterId, until),
  night: () => current,
  forgetPlayer: (playerId) => sent.delete(playerId),
};
