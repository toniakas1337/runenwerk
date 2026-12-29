// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { RESOURCE, reach, limit, carriage } = require("./config.js");
const { Locale, report, refuse, locate, isSameArea, distance } = require("./base.js");

const Db = Core.service("db");
const World = Core.service("world");

const FIREPLACE = "fireplace";
const STOP = "stop";
const TITLE_MIN = 2;
const TITLE_MAX = 32;
const STEP_ASIDE = 2;
const SECONDS_MIN = 10;
const UNSEEN = /[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u2069\ufeff\s]+/g;

const places = new Map();
const lines = new Map();
const spots = new Map();
let onUse = () => {};

function markerId(id) {
  return `stop:${id}`;
}

function readPlace(row) {
  return {
    id: Number(row.id),
    kind: String(row.kind),
    title: String(row.title),
    isKnown: Number(row.is_known) === 1,
    spot: { x: Number(row.x), y: Number(row.y), z: Number(row.z), area: String(row.area_id), yaw: Number(row.yaw) },
  };
}

function readLine(row) {
  return { id: Number(row.id), first: Number(row.first_id), second: Number(row.second_id), price: Number(row.price), seconds: Number(row.seconds) };
}

async function load() {
  const placeRows = await Db.query("SELECT id, kind, title, is_known, area_id, x, y, z, yaw FROM rw_travel_place ORDER BY id");
  const lineRows = await Db.query("SELECT id, first_id, second_id, price, seconds FROM rw_travel_line ORDER BY id");
  for (const place of placeRows.map(readPlace)) places.set(place.id, place);
  for (const line of lineRows.map(readLine)) lines.set(line.id, line);
}

function shut({ id, kind }) {
  spots.get(id)?.();
  spots.delete(id);
  if (kind === STOP && carriage.hasMarker) World.removeMarker(markerId(id), RESOURCE);
}

function open(place) {
  const { id, kind, title, spot } = place;
  spots.set(
    id,
    World.registerSpot({
      id: `travel:${id}`,
      module: RESOURCE,
      name: title,
      text: Locale.text(`spot.${kind}`),
      place: spot,
      radius: reach,
      run: (player) => onUse(player, id),
    }),
  );
  if (kind === STOP && carriage.hasMarker) World.setMarker({ id: markerId(id), module: RESOURCE, name: title, place: spot }).catch(report);
}

function setUp(use) {
  onUse = use;
  for (const place of places.values()) {
    try {
      open(place);
    } catch (err) {
      report(err);
    }
  }
}

function put(place) {
  const old = places.get(place.id);
  if (old) shut(old);
  places.set(place.id, place);
  open(place);
}

function get(id) {
  return places.get(id) ?? null;
}

function demand(id) {
  return get(id) ?? refuse("place.gone");
}

function all() {
  return [...places.values()];
}

function fireplaces() {
  return all().filter(({ kind }) => kind === FIREPLACE);
}

function isAt(player, { spot }) {
  return distance(locate(player), spot) <= reach * STEP_ASIDE;
}

function nearest(player, kind) {
  const here = locate(player);
  const [hit] = all()
    .filter((place) => place.kind === kind)
    .map((place) => ({ id: place.id, far: distance(here, place.spot) }))
    .filter(({ far }) => far <= reach * STEP_ASIDE)
    .sort((a, b) => a.far - b.far);
  return hit?.id ?? null;
}

function linesFrom(id) {
  return [...lines.values()]
    .filter(({ first, second }) => first === id || second === id)
    .map(({ first, second, ...line }) => ({ ...line, to: get(first === id ? second : first) }))
    .filter(({ to }) => to !== null);
}

function readTitle(value) {
  const title = String(value ?? "").replace(UNSEEN, " ").trim();
  if (title.length < TITLE_MIN || title.length > TITLE_MAX) refuse("place.badTitle", { min: TITLE_MIN, max: TITLE_MAX });
  return title;
}

function turn(yaw) {
  return yaw > 0 ? yaw - 180 : yaw + 180;
}

function stand(player, isTurned) {
  const here = locate(player) ?? refuse("place.noArea");
  return { ...here, yaw: isTurned === true ? turn(here.yaw) : here.yaw };
}

async function create(player, { kind, title: rawTitle, isKnown: rawKnown, isTurned }) {
  if (kind !== FIREPLACE && kind !== STOP) refuse("place.gone");
  const title = readTitle(rawTitle);
  if (places.size >= limit) refuse("place.tooMany", { max: limit });
  const spot = stand(player, isTurned);
  const isKnown = kind === FIREPLACE && rawKnown === true;
  const row = await Db.query("INSERT INTO rw_travel_place (kind, title, is_known, area_id, x, y, z, yaw) VALUES (?, ?, ?, ?, ?, ?, ?, ?)", [
    kind, title, isKnown ? 1 : 0, spot.area, spot.x, spot.y, spot.z, spot.yaw,
  ]);
  const place = { id: Number(row.insertId), kind, title, isKnown, spot };
  put(place);
  console.info(`[${RESOURCE}] Place ${place.id} "${title}" (${kind}) set by account ${player.accountId} in ${spot.area}`);
  return Locale.text(`place.saved.${kind}`, { title });
}

async function change(player, { id, title: rawTitle, isKnown: rawKnown }) {
  const place = demand(id);
  const title = readTitle(rawTitle);
  const isKnown = place.kind === FIREPLACE && rawKnown === true;
  await Db.query("UPDATE rw_travel_place SET title = ?, is_known = ? WHERE id = ?", [title, isKnown ? 1 : 0, id]);
  put({ ...demand(id), title, isKnown });
  console.info(`[${RESOURCE}] Place ${id} is now "${title}", changed by account ${player.accountId}`);
  return Locale.text("place.changed", { title });
}

async function move(player, { id, isTurned }) {
  const place = demand(id);
  const spot = stand(player, isTurned);
  if (!isSameArea(spot, place.spot) && linesFrom(id).length) refuse("line.otherArea");
  await Db.query("UPDATE rw_travel_place SET area_id = ?, x = ?, y = ?, z = ?, yaw = ? WHERE id = ?", [spot.area, spot.x, spot.y, spot.z, spot.yaw, id]);
  put({ ...demand(id), spot });
  console.info(`[${RESOURCE}] Place ${id} "${place.title}" moved by account ${player.accountId}`);
  return Locale.text("place.moved", { title: place.title });
}

async function remove(player, { id }) {
  const place = demand(id);
  await Db.query("DELETE FROM rw_travel_line WHERE first_id = ? OR second_id = ?", [id, id]);
  await Db.query("DELETE FROM rw_travel_known WHERE place_id = ?", [id]);
  await Db.query("DELETE FROM rw_travel_place WHERE id = ?", [id]);
  for (const line of [...lines.values()]) if (line.first === id || line.second === id) lines.delete(line.id);
  places.delete(id);
  shut(place);
  console.info(`[${RESOURCE}] Place ${id} "${place.title}" removed by account ${player.accountId}`);
  return Locale.text("place.removed", { title: place.title });
}

function wholeBetween(value, min, max, key) {
  if (!Number.isInteger(value) || value < min || value > max) refuse(key, { min, max });
  return value;
}

async function link(player, { from, to, price: rawPrice, seconds: rawSeconds }) {
  const ends = [demand(from), demand(to)];
  if (from === to || ends.some(({ kind }) => kind !== STOP)) refuse("line.badStops");
  if (!isSameArea(ends[0].spot, ends[1].spot)) refuse("line.otherArea");
  const price = wholeBetween(rawPrice, 0, carriage.maxPrice, "line.badPrice");
  const seconds = wholeBetween(rawSeconds, SECONDS_MIN, carriage.maxSeconds, "line.badSeconds");
  const [first, second] = [from, to].sort((a, b) => a - b);
  await Db.query("INSERT INTO rw_travel_line (first_id, second_id, price, seconds) VALUES (?, ?, ?, ?) ON DUPLICATE KEY UPDATE price = VALUES(price), seconds = VALUES(seconds)", [
    first, second, price, seconds,
  ]);
  const [row] = await Db.query("SELECT id, first_id, second_id, price, seconds FROM rw_travel_line WHERE first_id = ? AND second_id = ?", [first, second]);
  lines.set(Number(row.id), readLine(row));
  console.info(`[${RESOURCE}] Line between ${first} and ${second} for ${price} galleons in ${seconds} s, set by account ${player.accountId}`);
  return Locale.text("line.saved", { from: ends[0].title, to: ends[1].title });
}

async function unlink(player, { id }) {
  if (!lines.has(id)) refuse("line.gone");
  await Db.query("DELETE FROM rw_travel_line WHERE id = ?", [id]);
  lines.delete(id);
  console.info(`[${RESOURCE}] Line ${id} removed by account ${player.accountId}`);
  return Locale.text("line.removed");
}

module.exports = { FIREPLACE, STOP, SECONDS_MIN, load, setUp, get, demand, all, fireplaces, isAt, nearest, linesFrom, create, change, move, remove, link, unlink };
