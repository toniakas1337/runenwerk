// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { Refusal, readText, readInteger, demand, settle } = require("./validate.js");
const Log = require("./log.js");

const RESOURCE = "rw-panel";
const CM_PER_METRE = 100;
const KEY_MAX = 80;
const SLUG_MAX = 24;
const ARRIVED = 0;
const TIMED_OUT = 5;
const LETTERS = new Map([["ä", "ae"], ["ö", "oe"], ["ü", "ue"], ["ß", "ss"]]);

const Locale = Core.locale(RESOURCE);
const Registry = Core.places();

function readKey({ key }) {
  return demand(readText(key, 1, KEY_MAX), Locale.text("places.gone"));
}

function readId({ id }) {
  return demand(readInteger(id, 1, Number.MAX_SAFE_INTEGER) ?? readText(id, 1, KEY_MAX), Locale.text("places.gone"));
}

function toSlug(value) {
  const plain = value.toLowerCase().replace(/[äöüß]/g, (letter) => LETTERS.get(letter));
  return plain.replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, SLUG_MAX);
}

const READERS = {
  text: ({ max }, value) => demand(readText(value ?? "", 0, max), Locale.text("places.tooLong", { max })),
  slug: ({ max }, value) => toSlug(demand(readText(value ?? "", 0, max), Locale.text("places.tooLong", { max }))),
  switch: (field, value) => value === true,
  number: ({ label, min, max }, value) => demand(readInteger(value, min, max), Locale.text("places.badNumber", { label, min, max })),
  choice: ({ options }, value) => demand(options.find(({ id }) => id === value)?.id, Locale.text("places.badChoice")),
};

function readValues(fields, raw) {
  const given = raw && typeof raw === "object" ? raw : {};
  const wanted = fields.filter(({ only }) => !only || given[only.field] === only.value);
  return Object.fromEntries(wanted.map((field) => [field.id, READERS[field.kind](field, given[field.id])]));
}

async function find(player, data) {
  return demand(await Registry.read(player, readKey(data)), Locale.text("places.gone"));
}

async function findPlace(player, data) {
  const id = readId(data);
  const kind = await find(player, data);
  return { kind, place: demand(kind.places.find((entry) => entry.id === id), Locale.text("places.gone")) };
}

function finish(result) {
  return settle(demand(result, Locale.text("places.gone")));
}

function isSameArea(player, place) {
  const area = player.location()?.areaId;
  return Boolean(area) && String(area).toLowerCase() === String(place.area).toLowerCase();
}

function measure(player, place) {
  const here = player.position;
  if (!here || !isSameArea(player, place)) return null;
  return Math.round(Math.hypot(here.x - place.x, here.y - place.y, here.z - place.z) / CM_PER_METRE);
}

function describe(player, { place, ...entry }) {
  return { ...entry, metres: measure(player, place), area: String(place.area) };
}

function compare(a, b) {
  return (a.metres ?? Infinity) - (b.metres ?? Infinity) || a.name.localeCompare(b.name);
}

async function readOverview(player) {
  return { what: "places", kinds: await Registry.overview(player) };
}

async function readKind(player, data) {
  const kind = await Registry.read(player, readKey(data));
  if (!kind) return { what: "place", key: data.key, isGone: true };
  return { what: "place", kind: { ...kind, places: kind.places.map((entry) => describe(player, entry)).sort(compare) } };
}

async function setPlace({ player, data }) {
  const kind = await find(player, data);
  const text = finish(await Registry.set(player, kind.key, readValues(kind.fields, data.values)));
  await Log.write(player, "place-set", null, Locale.text("places.log", { kind: kind.name, text }));
  return text;
}

async function removePlace({ player, data }) {
  const { kind, place } = await findPlace(player, data);
  const text = finish(await Registry.remove(player, kind.key, place.id));
  await Log.write(player, "place-remove", null, Locale.text("places.log", { kind: kind.name, text }));
  return text;
}

async function travelToPlace({ player, data }) {
  const { kind, place } = await findPlace(player, data);
  const { x, y, z, yaw } = place.place;
  if (!isSameArea(player, place.place)) throw new Refusal(Locale.text("places.otherArea"));
  const { status } = await player.teleportAsync(x, y, z, { yaw });
  if (status !== ARRIVED) throw new Refusal(Locale.text(status === TIMED_OUT ? "error.travelTimeout" : "error.travelFailed"));
  await Log.write(player, "place-travel", null, Locale.text("places.log", { kind: kind.name, text: place.name }));
  return Locale.text("places.arrived", { name: place.name });
}

async function checkPage({ player, data }) {
  const kind = await find(player, data);
  if (!kind.hasPage) throw new Refusal(Locale.text("places.gone"));
  return "";
}

const PLACES = new Map([
  ["place-set", { permission: "view", run: setPlace }],
  ["place-remove", { permission: "view", run: removePlace }],
  ["place-travel", { permission: "travel", run: travelToPlace }],
  ["place-open", { permission: "view", run: checkPage, after: ({ player, data }) => Registry.open(player, data.key) }],
]);

module.exports = { PLACES, readOverview, readKind };
