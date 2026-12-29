// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const Characters = Core.service("characters");

const RESOURCE = "rw-duel";
const VIEW_DEGREES = 35;
const HALF_TURN = 180;
const NUMBER = /^#(\d{1,5})$/;

const Locale = Core.locale(RESOURCE);

function locate(player) {
  if (player.connected === false) return null;
  const location = player.location?.();
  const position = player.position;
  if (!location || !position) return null;
  return {
    area: String(location.areaId).toLowerCase(),
    world: player.virtualWorld ?? 0,
    x: position.x,
    y: position.y,
    z: position.z,
    yaw: Number(location.yaw) || 0,
  };
}

function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
}

function isTogether(a, b) {
  return a.area === b.area && a.world === b.world;
}

function isNear(a, b, limit) {
  const here = locate(a);
  const there = locate(b);
  return Boolean(here && there) && isTogether(here, there) && distance(here, there) <= limit;
}

function isApart(a, b, limit) {
  const here = locate(a);
  const there = locate(b);
  if (!here || !there) return false;
  return !isTogether(here, there) || distance(here, there) > limit;
}

function angle(me, place) {
  const direction = (Math.atan2(place.y - me.y, place.x - me.x) * HALF_TURN) / Math.PI;
  return Math.abs(((direction - me.yaw + 3 * HALF_TURN) % (2 * HALF_TURN)) - HALF_TURN);
}

function collect(player, me, radius) {
  return PlayerManager.getAll()
    .filter((other) => other.id !== player.id)
    .map((other) => ({ player: other, character: Characters.active(other), place: locate(other) }))
    .filter(({ character, place }) => character && place && isTogether(me, place) && distance(me, place) <= radius);
}

function pickByView(me, near) {
  const ahead = near.filter(({ place }) => angle(me, place) <= VIEW_DEGREES);
  if (ahead.length) return ahead.reduce((best, one) => (angle(me, one.place) < angle(me, best.place) ? one : best));
  return near.reduce((best, one) => (distance(me, one.place) < distance(me, best.place) ? one : best));
}

function matches(name, wanted) {
  return name.startsWith(wanted) || name.split(/\s+/).some((part) => part.startsWith(wanted));
}

function pickByName(near, word) {
  const wanted = word.toLowerCase();
  const number = NUMBER.exec(word);
  if (number) return near.filter(({ player }) => player.id === Number(number[1]));
  const exact = near.filter(({ character }) => character.name.toLowerCase() === wanted);
  return exact.length ? exact : near.filter(({ character }) => matches(character.name.toLowerCase(), wanted));
}

function search(player, word, radius) {
  const me = locate(player);
  if (!me) return { reason: Locale.text("target.noArea") };
  const near = collect(player, me, radius);
  if (!word) return near.length ? pickByView(me, near) : { reason: Locale.text("target.nobody") };
  const hits = pickByName(near, word);
  if (hits.length === 1) return hits[0];
  if (hits.length > 1) return { reason: Locale.text("target.several") };
  return { reason: Locale.text("target.noMatch", { word }) };
}

function bystanders(centres, limit) {
  const places = centres.map(locate).filter(Boolean);
  return PlayerManager.getAll().filter((player) => {
    const place = locate(player);
    return Boolean(place) && places.some((centre) => isTogether(centre, place) && distance(centre, place) <= limit);
  });
}

module.exports = { search, isNear, isApart, bystanders };
