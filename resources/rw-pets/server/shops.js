// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { RESOURCE, shops: settings } = require("./config.js");
const { Locale, report, refuse, locate, distance } = require("./base.js");

const Db = Core.service("db");
const World = Core.service("world");

const TITLE_MIN = 2;
const TITLE_MAX = 32;
const SEATED_REACH = 2;
const UNSEEN = /[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u2069\ufeff\s]+/g;

const shops = new Map();
const spots = new Map();
let onUse = () => {};
let model = "";

function markerId(id) {
  return `shop:${id}`;
}

function readRow(row) {
  return {
    id: Number(row.id),
    title: String(row.title),
    place: { x: Number(row.x), y: Number(row.y), z: Number(row.z), area: String(row.area_id), yaw: Number(row.yaw) },
  };
}

function open(shop) {
  const { id, title, place } = shop;
  spots.set(id, World.registerSpot({
    id: `petshop:${id}`,
    module: RESOURCE,
    name: title,
    text: Locale.text("shops.spot"),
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
  console.warn(`[${RESOURCE}] The game does not allow the character model ${settings.characterModel}, the pet shops stay without a character`);
  return "";
}

async function setUp(use) {
  onUse = use;
  model = readModel();
  const rows = await Db.query("SELECT id, title, area_id, x, y, z, yaw FROM rw_pets_shop ORDER BY id");
  for (const shop of rows.map(readRow)) {
    shops.set(shop.id, shop);
    try {
      open(shop);
    } catch (err) {
      report(err);
    }
  }
}

function gapTo(player, shop) {
  const here = locate(player);
  return here ? distance(here, { ...shop.place, world: here.world }) : Infinity;
}

function isAt(player, id) {
  const shop = shops.get(id);
  return Boolean(shop) && gapTo(player, shop) <= settings.reach * SEATED_REACH;
}

function readTitle(value) {
  const title = String(value ?? "").replace(UNSEEN, " ").trim();
  if (title.length < TITLE_MIN || title.length > TITLE_MAX) refuse("shops.badTitle", { min: TITLE_MIN, max: TITLE_MAX });
  return title;
}

async function create(player, { title: wanted }) {
  const title = readTitle(wanted);
  if (shops.size >= settings.limit) refuse("shops.tooMany", { max: settings.limit });
  const { world, ...place } = locate(player) ?? refuse("shops.noArea");
  const row = await Db.query("INSERT INTO rw_pets_shop (title, area_id, x, y, z, yaw) VALUES (?, ?, ?, ?, ?, ?)", [
    title, place.area, place.x, place.y, place.z, place.yaw,
  ]);
  const shop = { id: Number(row.insertId), title, place };
  shops.set(shop.id, shop);
  open(shop);
  console.info(`[${RESOURCE}] Pet shop ${shop.id} "${title}" set by account ${player.accountId} in ${place.area}`);
  return Locale.text("shops.saved", { title });
}

async function remove(player, { id }) {
  const shop = shops.get(id) ?? refuse("shops.gone");
  await Db.query("DELETE FROM rw_pets_shop WHERE id = ?", [shop.id]);
  shops.delete(shop.id);
  shut(shop.id);
  console.info(`[${RESOURCE}] Pet shop ${shop.id} "${shop.title}" removed by account ${player.accountId}`);
  return Locale.text("shops.removed", { title: shop.title });
}

module.exports = { setUp, isAt, get: (id) => shops.get(id) ?? null, all: () => [...shops.values()], create, remove };
