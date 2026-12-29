// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { talk } = require("./config.js");
const Place = require("./place.js");
const Texts = require("./texts.js");

const Db = Core.service("db");

const rumors = new Map();
const echoes = new Map();

function shape(row) {
  return {
    id: Number(row.id),
    textId: Number(row.text_id),
    loss: Number(row.loss),
    place: { x: Number(row.x), y: Number(row.y), z: Number(row.z), area: String(row.area_id) },
    endsAt: Number(row.ends_at),
  };
}

async function setUp() {
  const now = Date.now();
  for (const rumor of await Texts.select("state = 'talked' AND is_hidden = 0 AND ends_at > ?", [now])) rumors.set(rumor.id, rumor);
  for (const echo of (await Db.query("SELECT * FROM rw_rumors_echo WHERE ends_at > ?", [now])).map(shape)) echoes.set(echo.id, echo);
}

function keep(rumor) {
  rumors.set(rumor.id, rumor);
}

function rumor(id) {
  const found = rumors.get(id);
  return found && found.endsAt > Date.now() ? found : null;
}

async function add(textId, loss, place) {
  const endsAt = Math.min(Date.now() + talk.placeMs, rumors.get(textId).endsAt);
  const row = await Db.query("INSERT INTO rw_rumors_echo (text_id, loss, area_id, x, y, z, ends_at) VALUES (?, ?, ?, ?, ?, ?, ?)", [
    textId, loss, place.area, place.x, place.y, place.z, endsAt,
  ]);
  const id = Number(row.insertId);
  echoes.set(id, { id, textId, loss, place, endsAt });
}

function live() {
  const now = Date.now();
  return [...echoes.values()].filter((echo) => echo.endsAt > now && rumor(echo.textId));
}

function around(here, all) {
  return all.filter(({ place }) => Math.abs(place.z - here.z) <= talk.height && Place.distance(here, place) <= talk.reach);
}

function hangsNear(textId, place) {
  return live().some((echo) => echo.textId === textId && Place.distance(place, echo.place) <= talk.apart);
}

function stop(textId) {
  rumors.delete(textId);
}

function sweep() {
  const now = Date.now();
  for (const [id, { endsAt }] of rumors) if (endsAt <= now) rumors.delete(id);
  for (const [id, { endsAt }] of echoes) if (endsAt <= now) echoes.delete(id);
}

module.exports = { setUp, keep, rumor, add, live, around, hangsNear, stop, sweep };
