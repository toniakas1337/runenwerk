// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Lens = require("./lens.js");
const { along, forward, findFrame, shotOf } = require("./math.js");
const Scene = require("./scene.js");
const Watch = require("./watch.js");

const TICK_MS = 100;
const ASIDE_DEGREES = -14;
const PITCH = -11;
const LOOK_CM = 1500;
const NEAR = { radius: 1500, limit: 200, hidden: false };
const NEAR_MAX = 60;
const CM_PER_METRE = 100;
const PIECE = "sample";
const MESH_PATH = /^\/Game\/[\w/-]+\.\w+$/;

let bench = null;
let timer = null;
let onLeave = () => {};

function aimedMesh() {
  const eye = Camera.capture();
  if (!eye) return "";
  const end = along(eye.position, forward(eye.rotation.yaw, eye.rotation.pitch), LOOK_CM);
  const key = World.lineTrace(eye.position, end, { channel: "visibility" })?.levelObject;
  const mesh = key ? LevelObjects.describe(key)?.mesh : "";
  return MESH_PATH.test(mesh ?? "") ? mesh : "";
}

function meshesOf({ mesh, instanced = [] }) {
  return [mesh, ...instanced.map((entry) => entry.mesh)].filter((path) => MESH_PATH.test(path ?? ""));
}

function nearby() {
  const found = new Map();
  if (bench?.aimed) found.set(bench.aimed, { path: bench.aimed, metres: null });
  for (const object of LevelObjects.near(NEAR)) {
    const metres = Math.round((object.distance ?? 0) / CM_PER_METRE);
    for (const path of meshesOf(object)) if (!found.has(path)) found.set(path, { path, metres });
  }
  return [...found.values()].slice(0, NEAR_MAX);
}

function beat() {
  const trouble = Watch.trouble() || (Lens.isHeld() ? "" : "camera");
  if (trouble) {
    end();
    onLeave(trouble);
    return;
  }
  Scene.tick(Date.now());
}

function begin(leave) {
  onLeave = leave;
  if (bench) return true;
  if (Watch.obstacle()) return false;
  const aimed = Scene.risk(aimedMesh, "") ?? "";
  const head = Lens.findHead();
  const frame = head && findFrame(head, Lens.facing(), "eye", Lens.measure);
  if (!frame) return false;
  const yaw = frame.yaw + ASIDE_DEGREES;
  bench = { aimed, spot: { ...along(frame.eye, forward(yaw, PITCH), frame.reach), yaw: yaw + 180, row: "single", size: frame.reach / 170 } };
  LocalPlayer.stopPlayerInput();
  if (!Scene.risk(() => Lens.glideTo(shotOf(frame)), false)) {
    end();
    return false;
  }
  Watch.begin();
  timer = setInterval(() => Scene.risk(beat), TICK_MS);
  return true;
}

function show(model) {
  if (!bench) return { isShown: false };
  const now = Date.now();
  Scene.clear();
  Scene.lay([{ id: PIECE, model, state: "ready" }], [bench.spot], now);
  Scene.tick(now);
  const fit = Scene.fitted(PIECE);
  if (!fit || fit.path !== model.path) return { isShown: false };
  return { isShown: true, scale: fit.scale, lift: fit.lift, isMeasured: fit.isMeasured };
}

function end() {
  clearInterval(timer);
  timer = null;
  if (!bench) return;
  bench = null;
  Scene.risk(() => Watch.end());
  Scene.risk(() => LocalPlayer.restorePlayerInput());
  Scene.risk(() => Lens.giveBack(false));
  Scene.risk(() => Scene.clear());
}

module.exports = { begin, show, nearby, end, isBusy: () => bench !== null };
