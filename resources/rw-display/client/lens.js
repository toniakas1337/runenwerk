// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const { gap, nearestYaw } = require("./math.js");

const GLIDE_S = 1.1;
const BACK_S = 0.8;
const FLOOR_PROBE = { up: 40, down: 260 };
const HIPS = 90;
const HEAD = 155;

let isOurs = false;

function measure(from, to) {
  const hit = World.lineTrace(from, to, { channel: "camera" });
  return hit ? hit.distance : gap(from, to);
}

function findHead() {
  const here = LocalPlayer.getPosition();
  if (!here) return null;
  const top = { x: here.x, y: here.y, z: here.z + FLOOR_PROBE.up };
  const hit = World.lineTrace(top, { ...top, z: here.z - FLOOR_PROBE.down }, { channel: "camera" });
  const floor = hit ? hit.location.z : here.z - HIPS;
  return { x: here.x, y: here.y, z: floor + HEAD };
}

function facing() {
  return LocalPlayer.getRotation()?.yaw ?? LocalPlayer.getControlRotation()?.yaw ?? 0;
}

function glideTo(shot) {
  const start = Camera.capture();
  if (!start) return false;
  Camera.clearLookAt();
  if (!Camera.activate(start, { duration: 0 })) return false;
  isOurs = true;
  const { rotation } = shot;
  const target = { ...shot, rotation: { ...rotation, yaw: nearestYaw(start.rotation.yaw, rotation.yaw) } };
  return Camera.animateTo(target, { duration: GLIDE_S, easing: "easeInOut" });
}

function isHeld() {
  return isOurs && Camera.active;
}

function giveBack(isQuick) {
  if (!isOurs) return;
  isOurs = false;
  Camera.clearLookAt();
  if (Camera.active) Camera.restore({ duration: isQuick ? 0.25 : BACK_S });
}

module.exports = { GLIDE_MS: GLIDE_S * 1000, measure, findHead, facing, glideTo, isHeld, giveBack };
