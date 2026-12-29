// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const { RESOURCE, SECOND_MS, throwing } = require("./config.js");
const { attempt } = require("./base.js");
const Place = require("./place.js");

const EFFECT_RANGE_CM = 6000;
const SOUND_RANGE_CM = 3000;
const FOG_FADE_S = 2;

const fogs = new Map();
let serial = 0;

function nextKey(what) {
  serial += 1;
  return `${RESOURCE}:${what}:${serial}`;
}

function effect(spot, { path, scale = 1 }, seconds) {
  const fx = attempt(() => Fx.create(nextKey("fx"), path, { ...Place.floor(spot), scale, ttl: seconds, streamRange: EFFECT_RANGE_CM }));
  if (fx) attempt(() => fx.setVirtualWorld(spot.world, spot.map));
  return fx;
}

function sound(spot, event) {
  if (event) attempt(() => Audio.playSoundAt(event, spot.x, spot.y, spot.z, { range: SOUND_RANGE_CM, virtualWorld: spot.world, map: spot.map }));
}

function clearFog(key) {
  clearTimeout(fogs.get(key));
  fogs.delete(key);
  attempt(() => Zone.destroy(key));
}

function fog(spot, radius, { seconds, density, color, tint }) {
  const key = nextKey("fog");
  const hazard = { damagePerSecond: 0, fog: { density, color }, tint: { color: tint }, fade: FOG_FADE_S };
  const zone = attempt(() =>
    Zone.create(key, { type: "sphere", center: { x: spot.x, y: spot.y, z: spot.z }, radius }, { virtualWorld: spot.world, map: spot.map, hazard }),
  );
  if (zone) fogs.set(key, setTimeout(() => clearFog(key), seconds * SECOND_MS));
}

function goOff(spot, good) {
  if (good.effect) effect(spot, good.effect, good.effect.seconds);
  sound(spot, good.sound);
  if (good.fog) fog(spot, good.radius, good.fog);
}

function bait(spot, { path, scale = 1 }, seconds) {
  const { x, y, z } = Place.floor(spot);
  const thing = attempt(() => WorldObject.create(nextKey("bait"), path, { x, y, z, yaw: spot.yaw, scale, collision: false, ttl: seconds, streamRange: EFFECT_RANGE_CM }));
  if (thing) attempt(() => thing.setVirtualWorld(spot.world, spot.map));
  return thing;
}

function lay(spot, good, seconds) {
  const things = [good.sign ? effect(spot, good.sign, seconds) : null, good.bait ? bait(spot, good.bait, seconds) : null].filter(Boolean);
  return () => things.forEach((thing) => attempt(() => thing.destroy()));
}

function gesture(player) {
  if (throwing.ability) attempt(() => player.playAbility?.(throwing.ability, "PartialBody"));
}

module.exports = { goOff, lay, gesture, cleanUp: () => [...fogs.keys()].forEach(clearFog) };
