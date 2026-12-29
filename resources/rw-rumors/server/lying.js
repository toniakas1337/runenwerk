// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { RESOURCE, notes } = require("./config.js");
const { Locale, report, attempt } = require("./base.js");
const Place = require("./place.js");
const Texts = require("./texts.js");

const World = Core.service("world");

const REACH_SLACK = 1.7;
const SPOT_PRIORITY = -10;

const lying = new Map();
let onUse = () => {};

function objectKey(id) {
  return `${RESOURCE}:note:${id}`;
}

function reachOf(note) {
  return note.isUnderDoor ? notes.doorReach : notes.reach;
}

function show(note) {
  const { id, place } = note;
  const close = World.registerSpot({
    id: `rumornote:${id}`,
    module: RESOURCE,
    name: Locale.text(note.isUnderDoor ? "notes.spotDoor" : "notes.spot"),
    text: Locale.text("notes.spotText"),
    place,
    radius: reachOf(note),
    priority: SPOT_PRIORITY,
    run: (player) => onUse(player, id),
  });
  lying.set(id, { note, close });
  attempt(() => Place.standObject(objectKey(id), notes.model, place));
}

function clear(id) {
  const entry = lying.get(id);
  if (!entry) return;
  lying.delete(id);
  attempt(entry.close);
  attempt(() => Place.dropObject(objectKey(id), notes.model));
}

function isAt(player, id) {
  const entry = lying.get(id);
  return Boolean(entry) && Place.distance(Place.locate(player), entry.note.place) <= reachOf(entry.note) * REACH_SLACK;
}

function countAround(place, radius) {
  return [...lying.values()].filter(({ note }) => Place.distance(place, note.place) <= radius).length;
}

async function setUp(use) {
  onUse = use;
  for (const note of await Texts.select("state = 'lying' AND is_hidden = 0 AND ends_at > ?", [Date.now()])) {
    try {
      show(note);
    } catch (err) {
      report(err);
    }
  }
}

function cleanUp() {
  for (const id of [...lying.keys()]) clear(id);
}

module.exports = { setUp, cleanUp, show, clear, isAt, countAround, count: () => lying.size };
