// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { RESOURCE, boards: settings } = require("./config.js");
const { Locale, report, attempt, refuse } = require("./base.js");
const Place = require("./place.js");
const Words = require("./words.js");

const Db = Core.service("db");
const World = Core.service("world");

const TITLE_MIN = 2;
const TITLE_MAX = 40;
const REACH_SLACK = 1.6;
const STAND_AHEAD = 100;
const TURN_DEGREES = 45;
const FULL_TURN = 360;

const boards = new Map();
const spots = new Map();
let onUse = () => {};

function key(id) {
  return `${RESOURCE}:board:${id}`;
}

function shape(row) {
  return {
    id: Number(row.id),
    title: String(row.title),
    hasModel: Number(row.has_model) === 1,
    place: { x: Number(row.x), y: Number(row.y), z: Number(row.z), area: String(row.area_id), yaw: Number(row.yaw) },
  };
}

function stand({ id, hasModel, place }) {
  if (hasModel) attempt(() => Place.standObject(key(id), settings.model, place));
}

function open(board) {
  const { id, title, place } = board;
  boards.set(id, board);
  spots.set(id, World.registerSpot({
    id: `noticeboard:${id}`,
    module: RESOURCE,
    name: title,
    text: Locale.text("boards.spot"),
    place,
    radius: settings.reach,
    run: (player) => onUse(player, id),
  }));
  if (settings.hasMarker) World.setMarker({ id: `board:${id}`, module: RESOURCE, name: title, place }).catch(report);
  stand(board);
}

function shut({ id, hasModel }) {
  spots.get(id)?.();
  spots.delete(id);
  boards.delete(id);
  if (settings.hasMarker) attempt(() => World.removeMarker(`board:${id}`, RESOURCE));
  if (hasModel) attempt(() => Place.dropObject(key(id), settings.model));
}

async function setUp(use) {
  onUse = use;
  for (const row of await Db.query("SELECT * FROM rw_rumors_board ORDER BY id")) {
    try {
      open(shape(row));
    } catch (err) {
      report(err);
    }
  }
}

function cleanUp() {
  for (const board of [...boards.values()]) if (board.hasModel) attempt(() => Place.dropObject(key(board.id), settings.model));
}

function demand(id) {
  return boards.get(id) ?? refuse("boards.gone");
}

function isAt(player, id) {
  const board = boards.get(id);
  return Boolean(board) && Place.distance(Place.locate(player), board.place) <= settings.reach * REACH_SLACK;
}

function isNear(place, radius) {
  return [...boards.values()].some((board) => Place.distance(place, board.place) <= radius);
}

function nearest(player) {
  return [...boards.keys()].find((id) => isAt(player, id)) ?? null;
}

async function create(who, player, { title: wanted, hasModel }) {
  const title = Words.readLine(wanted);
  if (title.length < TITLE_MIN || title.length > TITLE_MAX) refuse("boards.badTitle", { min: TITLE_MIN, max: TITLE_MAX });
  if (boards.size >= settings.limit) refuse("boards.tooMany", { max: settings.limit });
  const stands = hasModel === true && settings.model !== "";
  const here = Place.demand(player);
  const place = stands ? Place.ahead(here, STAND_AHEAD) : here;
  const row = await Db.query("INSERT INTO rw_rumors_board (title, has_model, area_id, x, y, z, yaw) VALUES (?, ?, ?, ?, ?, ?, ?)", [
    title, stands ? 1 : 0, place.area, place.x, place.y, place.z, place.yaw,
  ]);
  const { world, ...spot } = place;
  open({ id: Number(row.insertId), title, hasModel: stands, place: spot });
  console.info(`[${RESOURCE}] Notice board ${row.insertId} "${title}" set by account ${who.account} in ${place.area}`);
  return Locale.text("boards.created", { title });
}

async function turn(who, player, { id }) {
  const board = demand(id);
  if (!board.hasModel) refuse("boards.noModel");
  const yaw = (board.place.yaw + TURN_DEGREES) % FULL_TURN;
  await Db.query("UPDATE rw_rumors_board SET yaw = ? WHERE id = ?", [yaw, id]);
  const turned = { ...board, place: { ...board.place, yaw } };
  boards.set(id, turned);
  attempt(() => Place.dropObject(key(id), settings.model));
  stand(turned);
  return Locale.text("boards.turned");
}

async function remove(who, { id }) {
  const board = demand(id);
  await Db.query("DELETE FROM rw_rumors_board WHERE id = ?", [id]);
  shut(board);
  console.info(`[${RESOURCE}] Notice board ${id} "${board.title}" removed by account ${who.account}`);
  return Locale.text("boards.removed", { title: board.title });
}

module.exports = {
  setUp,
  cleanUp,
  isAt,
  isNear,
  nearest,
  create,
  turn,
  remove,
  titleMax: TITLE_MAX,
  get: (id) => boards.get(id) ?? null,
  all: () => [...boards.values()],
};
