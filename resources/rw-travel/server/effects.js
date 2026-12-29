// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const { RESOURCE, SECOND_MS, effects, sounds } = require("./config.js");
const { report } = require("./base.js");

const FEET_CM = 90;
const FIRE_RANGE_CM = 6000;
const SOUND_RANGE_CM = 3000;

let serial = 0;

function attempt(run) {
  try {
    run();
  } catch (err) {
    report(err);
  }
}

function burn(player, { x, y, z, area }) {
  if (!effects.fire) return;
  serial += 1;
  const fire = Fx.create(`${RESOURCE}:${serial}`, effects.fire, { x, y, z: z - FEET_CM, ttl: effects.fireSeconds, streamRange: FIRE_RANGE_CM });
  fire?.setVirtualWorld(player.virtualWorld ?? 0, area);
}

function sound(player, event, { x, y, z, area }) {
  if (event) Audio.playSoundAt(event, x, y, z, { range: SOUND_RANGE_CM, virtualWorld: player.virtualWorld ?? 0, map: area });
}

function leaveByFloo(player, spot) {
  attempt(() => burn(player, spot));
  attempt(() => sound(player, sounds.flooLeave, spot));
}

function arriveByFloo(player, spot) {
  attempt(() => burn(player, spot));
  attempt(() => sound(player, sounds.flooArrive, spot));
}

function roll(player, durationMs) {
  if (!sounds.carriage) return;
  const stopEvent = sounds.carriageEnd || undefined;
  attempt(() => Audio.playSoundForPlayer(player, sounds.carriage, { duration: durationMs / SECOND_MS, stopEvent }));
}

module.exports = { leaveByFloo, arriveByFloo, roll };
