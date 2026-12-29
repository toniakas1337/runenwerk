// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { RESOURCE, SECOND_MS, MINUTE_MS, rules, traps: trapping } = require("./config.js");
const { Locale, Refusal, refuse, attempt, run, inform } = require("./base.js");
const Detention = require("./detention.js");
const Fairness = require("./fairness.js");
const Goods = require("./goods.js");
const Place = require("./place.js");
const RedHanded = require("./redhanded.js");
const Show = require("./show.js");
const Traps = require("./traps.js");
const Victims = require("./victims.js");

const Characters = Core.service("characters");

const HEIGHT_CM = 250;

const setting = new Set();
const lastSet = new Map();
const springing = new Set();

function demandCalm(character) {
  const rest = (lastSet.get(character.id) ?? 0) + rules.pause - Date.now();
  if (rest > 0) throw new Refusal(Locale.plural("set.wait", Math.ceil(rest / SECOND_MS)));
}

async function victimsAround(character, spot, good) {
  const near = Characters.sessions()
    .filter((session) => session.character)
    .map((session) => ({ ...session, here: Place.locate(session.player) }))
    .filter(({ here }) => here && Place.isNear(spot, here, { radius: good.radius, height: HEIGHT_CM }))
    .sort((a, b) => Place.distance(spot, a.here) - Place.distance(spot, b.here));
  const isOpen = await Promise.all(near.map((session) => Fairness.canHit(character.id, session.player, session.character)));
  return near.filter((session, n) => isOpen[n]).slice(0, rules.maxVictims);
}

async function victimInView(character, here, good) {
  const near = await victimsAround(character, here, good);
  return near
    .filter((session) => Place.angle(here, session.here) <= rules.aim)
    .sort((a, b) => Place.angle(here, a.here) - Place.angle(here, b.here))
    .slice(0, 1);
}

function hit(character, session, good) {
  Victims.strike(session.player, good);
  Fairness.note(character.id, session.character.id);
  inform(session.player, good.hit, "info");
}

function goOff(player, character, good, spot, found) {
  const victims = found.filter((session) => Fairness.isOpenTo(character.id, session.player, session.character));
  Show.goOff(spot, good);
  for (const session of victims) attempt(() => hit(character, session, good));
  const ids = victims.map((session) => session.character.id);
  console.info(`[${RESOURCE}] Character ${character.id} set off ${good.id}, victims: ${ids.join(", ") || "none"}`);
  return RedHanded.start(player, character, good, ids);
}

async function plan(player, character, good, here) {
  if (good.kind === "trap") {
    const reason = Traps.obstacle(character.id, here);
    if (reason) refuse(`set.${reason}`);
    return () => {
      Traps.lay({ id: character.id, name: character.name }, good, here);
      inform(player, Locale.plural("set.laid", Math.round(trapping.last / MINUTE_MS), { prank: good.name }), "success");
      console.info(`[${RESOURCE}] Character ${character.id} laid ${good.id} in ${here.area} (${[here.x, here.y, here.z].map(Math.round).join(", ")})`);
    };
  }
  if (good.kind === "aimed") {
    const victims = await victimInView(character, here, good);
    if (!victims.length) refuse("set.nobody");
    return () => goOff(player, character, good, Place.locate(victims[0].player) ?? here, victims);
  }
  const spot = Place.ahead(here, good.reach);
  const victims = await victimsAround(character, spot, good);
  return () => goOff(player, character, good, spot, victims);
}

async function set(player, character, good, pay) {
  if (Detention.isOwed(character.id)) refuse("set.detention");
  demandCalm(character);
  const here = Place.locate(player);
  if (!here?.map) refuse("set.nowhere");
  const reason = await Fairness.obstacle(player, character, here);
  if (reason) refuse(`set.${reason}`);
  const carryOut = await plan(player, character, good, here);
  if (!(await pay())) refuse("set.none", { prank: good.name });
  if (!Characters.isActive(player, character.id)) refuse("set.nowhere");
  lastSet.set(character.id, Date.now());
  Show.gesture(player);
  run(carryOut);
}

async function use(player, id, pay = () => true) {
  const good = Goods.get(id);
  const character = Characters.active(player);
  if (!character) refuse("noCharacter");
  if (!good) refuse("failed");
  if (setting.has(character.id)) refuse("set.busy");
  setting.add(character.id);
  try {
    await set(player, character, good, pay);
  } finally {
    setting.delete(character.id);
  }
}

async function spring(key, player) {
  const trap = Traps.get(key);
  const character = Characters.active(player);
  if (!trap || !character || springing.has(key)) return;
  springing.add(key);
  try {
    if (!(await Fairness.canHit(trap.owner.id, player, character)) || !Traps.clear(key)) return;
    await goOff(Characters.playerOf(trap.owner.id), trap.owner, trap.good, trap.spot, [{ player, character }]);
  } finally {
    springing.delete(key);
  }
}

module.exports = { use, spring };
