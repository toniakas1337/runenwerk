// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { RESOURCE, shelves: settings } = require("./config.js");
const { Locale, report, refuse, locate, distance } = require("./base.js");
const Books = require("./books.js");
const Catalogue = require("./catalogue.js");

const Db = Core.service("db");
const World = Core.service("world");

const TITLE_MIN = 2;
const TITLE_MAX = 40;
const SEATED_REACH = 1.6;
const KINDS = ["open", "forbidden"];
const UNSEEN = /[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u2069\ufeff\s]+/g;

const shelves = new Map();
const spots = new Map();
let onUse = () => {};

function readBooks(raw) {
  try {
    const list = JSON.parse(raw);
    return Array.isArray(list) ? list.map(String) : [];
  } catch {
    return [];
  }
}

function readRow(row) {
  return {
    id: Number(row.id),
    title: String(row.title),
    kind: String(row.kind),
    books: readBooks(row.books),
    place: { x: Number(row.x), y: Number(row.y), z: Number(row.z), area: String(row.area_id), yaw: Number(row.yaw) },
  };
}

async function load() {
  const rows = await Db.query("SELECT id, title, kind, books, area_id, x, y, z, yaw FROM rw_library_shelf ORDER BY id");
  shelves.clear();
  for (const shelf of rows.map(readRow)) shelves.set(shelf.id, shelf);
}

function markerId(id) {
  return `libraryshelf:${id}`;
}

function open(shelf) {
  const { id, title, kind, place } = shelf;
  spots.set(id, World.registerSpot({
    id: `libraryshelf:${id}`,
    module: RESOURCE,
    name: title,
    text: Locale.text(`shelves.spot.${kind}`),
    place,
    radius: settings.reach,
    run: (player) => onUse(player, id),
  }));
  if (settings.hasMarker) World.setMarker({ id: markerId(id), module: RESOURCE, name: title, place }).catch(report);
}

function shut(id) {
  spots.get(id)?.();
  spots.delete(id);
  if (settings.hasMarker) World.removeMarker(markerId(id), RESOURCE);
}

function setUp(use) {
  onUse = use;
  for (const shelf of shelves.values()) {
    try {
      open(shelf);
    } catch (err) {
      report(err);
    }
  }
}

function get(id) {
  return shelves.get(id) ?? null;
}

function demand(id) {
  return get(id) ?? refuse("shelves.gone");
}

function farFrom(player, shelf) {
  const here = locate(player);
  return here ? distance(here, { ...shelf.place, world: here.world }) : Infinity;
}

function isAt(player, id) {
  const shelf = get(id);
  return Boolean(shelf) && farFrom(player, shelf) <= settings.reach * SEATED_REACH;
}

function nearest(player) {
  const [hit] = [...shelves.values()]
    .map((shelf) => ({ id: shelf.id, far: farFrom(player, shelf) }))
    .filter(({ far }) => far <= settings.reach * SEATED_REACH)
    .sort((a, b) => a.far - b.far);
  return hit?.id ?? null;
}

function readTitle(value) {
  const title = String(value ?? "").replace(UNSEEN, " ").trim();
  if (title.length < TITLE_MIN || title.length > TITLE_MAX) refuse("shelves.badTitle", { min: TITLE_MIN, max: TITLE_MAX });
  return title;
}

async function create(player, order) {
  const title = readTitle(order.title);
  if (!KINDS.includes(order.kind)) refuse("shelves.badKind");
  if (shelves.size >= settings.limit) refuse("shelves.tooMany", { max: settings.limit });
  const here = locate(player) ?? refuse("shelves.noArea");
  const place = { x: here.x, y: here.y, z: here.z, area: here.area, yaw: here.yaw };
  const row = await Db.query("INSERT INTO rw_library_shelf (title, kind, books, area_id, x, y, z, yaw) VALUES (?, ?, '[]', ?, ?, ?, ?, ?)", [
    title, order.kind, place.area, place.x, place.y, place.z, place.yaw,
  ]);
  const shelf = { id: Number(row.insertId), title, kind: order.kind, books: [], place };
  shelves.set(shelf.id, shelf);
  open(shelf);
  console.info(`[${RESOURCE}] Shelf ${shelf.id} "${title}" (${shelf.kind}) set by account ${player.accountId} in ${place.area}`);
  return Locale.text("shelves.saved", { title });
}

async function remove(player, order) {
  const shelf = demand(order.id);
  await Db.query("DELETE FROM rw_library_shelf WHERE id = ?", [shelf.id]);
  shelves.delete(shelf.id);
  shut(shelf.id);
  console.info(`[${RESOURCE}] Shelf ${shelf.id} "${shelf.title}" removed by account ${player.accountId}`);
  return Locale.text("shelves.removed", { title: shelf.title });
}

async function toggle(player, order) {
  const shelf = demand(order.id);
  const id = String(order.book ?? "");
  const isThere = shelf.books.includes(id);
  const book = Catalogue.get(id);
  const isWholeKind = shelf.kind === "open" && Books.isKindEntry(id);
  if (!isThere && !isWholeKind && book?.kind !== shelf.kind) refuse("shelves.wrongBook");
  if (!isThere && !isWholeKind && shelf.books.filter(Catalogue.get).length >= settings.maxBooks) refuse("shelves.full", { max: settings.maxBooks });
  const books = isThere ? shelf.books.filter((other) => other !== id) : [...shelf.books, id];
  shelves.set(shelf.id, { ...shelf, books });
  await Db.query("UPDATE rw_library_shelf SET books = ? WHERE id = ?", [JSON.stringify(books), shelf.id]);
  return "";
}

function all() {
  return [...shelves.values()];
}

module.exports = { load, setUp, get, demand, isAt, nearest, create, remove, toggle, all };
