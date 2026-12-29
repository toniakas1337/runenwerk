// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { permission, floo, carriage, closesMapTravel } = require("./config.js");
const { Locale, locate, isSameArea, distance } = require("./base.js");
const Known = require("./known.js");
const Places = require("./places.js");
const Purse = require("./purse.js");

const Permissions = Core.service("permissions", ["can"]);

const CM_PER_METRE = 100;
const DEGREES = 180 / Math.PI;

function codes() {
  return { locale: Locale.code, texts: Locale.table("page.") };
}

async function mayManage(player) {
  return Core.has("permissions") && (await Permissions.can(player, permission)) === true;
}

function bearing(here, there) {
  const turned = Math.atan2(there.y - here.y, there.x - here.x) * DEGREES - here.yaw;
  return Math.round(((((turned + 180) % 360) + 360) % 360) - 180);
}

function metres(here, spot) {
  const far = distance(here, spot);
  return Number.isFinite(far) ? Math.round(far / CM_PER_METRE) : null;
}

function describe(here, { id, title, spot }) {
  return { id, title, metres: metres(here, spot), bearing: bearing(here, spot) };
}

async function purse(player) {
  const [cash, balance] = await Promise.all([Purse.cash(player), Purse.balance(player)]);
  return { cash, balance };
}

async function readFloo(player, character, place) {
  const here = locate(player) ?? place.spot;
  const others = Places.fireplaces().filter(({ id, spot }) => id !== place.id && isSameArea(spot, place.spot));
  const familiar = others.filter((other) => Known.knows(character.id, other));
  return {
    mode: "floo",
    title: place.title,
    places: familiar.map((other) => ({ ...describe(here, other), price: floo.price })),
    unknown: others.length - familiar.length,
    ...(await purse(player)),
  };
}

async function readStop(player, character, place) {
  const here = locate(player) ?? place.spot;
  return {
    mode: "stop",
    title: place.title,
    places: Places.linesFrom(place.id).map(({ to, price, seconds }) => ({ ...describe(here, to), price, seconds })),
    unknown: 0,
    ...(await purse(player)),
  };
}

function readStaff(player) {
  const here = locate(player);
  return {
    mode: "staff",
    places: Places.all().map((place) => ({
      id: place.id,
      kind: place.kind,
      title: place.title,
      isKnown: place.isKnown,
      metres: here ? metres(here, place.spot) : null,
      lines: Places.linesFrom(place.id).map(({ id, to, price, seconds }) => ({ id, to: to.id, price, seconds })),
    })),
    flooPrice: floo.price,
    line: { price: carriage.price, seconds: carriage.seconds, minSeconds: Places.SECONDS_MIN, maxPrice: carriage.maxPrice, maxSeconds: carriage.maxSeconds },
    isMapTravelOpen: !closesMapTravel,
  };
}

function read(player, character, { mode, placeId }) {
  if (mode === "staff") return readStaff(player);
  const place = Places.demand(placeId);
  return mode === "floo" ? readFloo(player, character, place) : readStop(player, character, place);
}

module.exports = { codes, mayManage, read };
