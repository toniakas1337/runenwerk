// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { RESOURCE, counters: settings } = require("./config.js");
const { Locale, report, refuse, locate, distance } = require("./base.js");
const { inTurn } = require("./turns.js");
const Due = require("./due.js");
const Till = require("./till.js");

const Characters = Core.service("characters");
const Db = Core.service("db");
const Jobs = Core.service("jobs", ["get", "list", "positions"]);
const World = Core.service("world");

const TITLE_MIN = 2;
const TITLE_MAX = 32;
const SEATED_REACH = 2;
const UNSEEN = /[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u2069\ufeff\s]+/g;

const counters = new Map();
const spots = new Map();
let onUse = () => {};
let model = "";

function markerId(id) {
  return `counter:${id}`;
}

function readRow(row) {
  return {
    id: Number(row.id),
    title: String(row.title),
    characterId: row.character_id === null ? null : Number(row.character_id),
    job: row.job === null ? null : String(row.job),
    lastKeeperId: row.last_keeper_id === null ? null : Number(row.last_keeper_id),
    place: { x: Number(row.x), y: Number(row.y), z: Number(row.z), area: String(row.area_id), yaw: Number(row.yaw) },
  };
}

async function load() {
  const rows = await Db.query("SELECT id, title, character_id, job, last_keeper_id, area_id, x, y, z, yaw FROM rw_trade_counter ORDER BY id");
  counters.clear();
  for (const counter of rows.map(readRow)) counters.set(counter.id, counter);
}

function open(counter) {
  const { id, title, place } = counter;
  spots.set(id, World.registerSpot({
    id: `shopcounter:${id}`,
    module: RESOURCE,
    name: title,
    text: Locale.text("counters.spot"),
    place,
    radius: settings.reach,
    character: model ? { model } : null,
    run: (player) => onUse(player, id),
  }));
  if (settings.hasMarker) World.setMarker({ id: markerId(id), module: RESOURCE, name: title, place }).catch(report);
}

function shut(id) {
  spots.get(id)?.();
  spots.delete(id);
  if (settings.hasMarker) World.removeMarker(markerId(id), RESOURCE);
}

function readModel() {
  if (!settings.characterModel) return "";
  if (Character.isAllowed(settings.characterModel)) return settings.characterModel;
  console.warn(`[${RESOURCE}] The game does not allow the character model ${settings.characterModel}, the counters stay without a character`);
  return "";
}

function setUp(use) {
  onUse = use;
  model = readModel();
  for (const counter of counters.values()) {
    try {
      open(counter);
    } catch (err) {
      report(err);
    }
  }
}

function get(id) {
  return counters.get(id) ?? null;
}

function demand(id) {
  return get(id) ?? refuse("counters.gone");
}

function isAt(player, id) {
  const counter = get(id);
  const here = locate(player);
  return Boolean(counter && here) && distance(here, { ...counter.place, world: here.world }) <= settings.reach * SEATED_REACH;
}

function nearest(player) {
  const here = locate(player);
  if (!here) return null;
  const [hit] = [...counters.values()]
    .map((counter) => ({ id: counter.id, far: distance(here, { ...counter.place, world: here.world }) }))
    .filter(({ far }) => far <= settings.reach * SEATED_REACH)
    .sort((a, b) => a.far - b.far);
  return hit?.id ?? null;
}

async function isKeeper(player, characterId, counter) {
  if (counter.characterId !== null) return counter.characterId === characterId;
  if (!Core.has("jobs")) return false;
  return (await Jobs.positions(player)).some((position) => position.job === counter.job && position.characterId === characterId);
}

function jobName(id) {
  return (Core.has("jobs") && Jobs.get(id)?.name) || id;
}

function jobs() {
  return Core.has("jobs") ? Jobs.list().map(({ id, name }) => ({ id, name: name || id })) : [];
}

async function ownerNames(list) {
  const ids = [...new Set(list.map(({ characterId }) => characterId).filter((id) => id !== null))];
  const names = new Map((await Characters.names(ids)).map(({ id, name }) => [id, name]));
  return new Map(list.map(({ id, characterId, job }) => [id, characterId === null ? jobName(job) : names.get(characterId) ?? Locale.text("counters.unknownOwner")]));
}

async function findCharacter(value) {
  const name = String(value ?? "").trim();
  if (!name) refuse("counters.noOwner");
  const rows = await Characters.byName(name);
  if (!rows.length) refuse("counters.unknownCharacter", { name });
  if (rows.length > 1) refuse("counters.ambiguous", { name });
  return rows[0].id;
}

async function readOwner({ kind, owner }) {
  if (kind === "job") {
    const id = String(owner ?? "");
    if (!jobs().some((job) => job.id === id)) refuse("counters.unknownJob");
    return { characterId: null, job: id };
  }
  return { characterId: await findCharacter(owner), job: null };
}

function readTitle(value) {
  const title = String(value ?? "").replace(UNSEEN, " ").trim();
  if (title.length < TITLE_MIN || title.length > TITLE_MAX) refuse("counters.badTitle", { min: TITLE_MIN, max: TITLE_MAX });
  return title;
}

async function create(player, order) {
  const title = readTitle(order.title);
  const owner = await readOwner(order);
  if (counters.size >= settings.limit) refuse("counters.tooMany", { max: settings.limit });
  const here = locate(player);
  if (!here) refuse("counters.noArea");
  const { world, ...place } = here;
  const row = await Db.query("INSERT INTO rw_trade_counter (title, character_id, job, area_id, x, y, z, yaw) VALUES (?, ?, ?, ?, ?, ?, ?, ?)", [
    title, owner.characterId, owner.job, place.area, place.x, place.y, place.z, place.yaw,
  ]);
  const counter = { id: Number(row.insertId), title, ...owner, lastKeeperId: null, place };
  counters.set(counter.id, counter);
  open(counter);
  console.info(`[${RESOURCE}] Counter ${counter.id} "${title}" for ${owner.job ?? owner.characterId} set by account ${player.accountId} in ${place.area}`);
  return Locale.text("counters.saved", { title });
}

async function release(counter) {
  const rows = await Db.query("SELECT DISTINCT character_id FROM rw_trade_goods WHERE counter_id = ? AND amount > 0", [counter.id]);
  await Db.query("DELETE FROM rw_trade_goods WHERE counter_id = ? AND amount = 0", [counter.id]);
  await Db.query("UPDATE rw_trade_goods SET counter_id = NULL, price = 0 WHERE counter_id = ?", [counter.id]);
  const heir = counter.characterId ?? counter.lastKeeperId;
  if (heir !== null) await Till.empty(counter.id, heir);
  for (const row of rows) Due.deliver(Number(row.character_id)).catch(report);
}

function assign(player, order) {
  return inTurn(order.id, async () => {
    const counter = demand(order.id);
    const owner = await readOwner(order);
    if (owner.characterId === counter.characterId && owner.job === counter.job) refuse("counters.sameOwner");
    await release(counter);
    await Db.query("UPDATE rw_trade_counter SET character_id = ?, job = ?, last_keeper_id = NULL WHERE id = ?", [owner.characterId, owner.job, counter.id]);
    counters.set(counter.id, { ...counter, ...owner, lastKeeperId: null });
    console.info(`[${RESOURCE}] Counter ${counter.id} "${counter.title}" given to ${owner.job ?? owner.characterId} by account ${player.accountId}`);
    return Locale.text("counters.assigned", { title: counter.title });
  });
}

function remove(player, order) {
  return inTurn(order.id, async () => {
    const counter = demand(order.id);
    await release(counter);
    await Db.query("DELETE FROM rw_trade_counter WHERE id = ?", [counter.id]);
    counters.delete(counter.id);
    shut(counter.id);
    console.info(`[${RESOURCE}] Counter ${counter.id} "${counter.title}" removed by account ${player.accountId}`);
    return Locale.text("counters.removed", { title: counter.title });
  });
}

async function noteKeeper(counter, characterId) {
  if (counter.lastKeeperId === characterId) return;
  await Db.query("UPDATE rw_trade_counter SET last_keeper_id = ? WHERE id = ?", [characterId, counter.id]);
  counters.set(counter.id, { ...counter, lastKeeperId: characterId });
}

function all() {
  return [...counters.values()];
}

module.exports = { load, setUp, get, demand, isAt, nearest, isKeeper, jobs, ownerNames, create, assign, remove, noteKeeper, all };
