// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const { forward, gap } = require("./math.js");

const RESOURCE = "rw-display";
const ARRIVE_MS = 60;
const LEAVE_MS = 25;
const FIT_CM = 21;
const PLAIN_SCALE = 0.6;
const PLAIN_LIFT = -8;
const RISE_CM = 6;
const RISE_MS = 320;
const TURN_PER_MS = 0.036;
const RESPAWN_MS = 50;
const BURST_MS = 1400;
const RING = 12;
const RING_DROP = 13;
const HEADING_EPSILON = 0.02;
const MOVED_EPSILON = 1;
const FULL_TURN = 360;

const GOLD = { r: 3.2, g: 1.9, b: 0.6, a: 1 };
const GOLD_SOFT = { r: 1.4, g: 0.85, b: 0.3, a: 0.55 };
const GOLD_DISC = { r: 1.2, g: 0.7, b: 0.2, a: 0.12 };
const EMBER = { r: 2.6, g: 0.55, b: 0.2, a: 1 };
const COOL = { r: 0.25, g: 0.4, b: 0.9, a: 0.5 };
const COOL_VEIL = { r: 0.05, g: 0.1, b: 0.3, a: 0.4 };
const ASH = { r: 0.3, g: 0.3, b: 0.35, a: 0.3 };
const ORB = { r: 1.6, g: 1.2, b: 0.5, a: 0.5 };
const BURST = "/Game/VFX/Particles/Magic/Lumos/P_Lumos_Muzzle.P_Lumos_Muzzle";
const MOTES = "/Game/VFX/Niagara/AmbientFX/Dust/VFX_NS_DustMotes_Local.VFX_NS_DustMotes_Local";

const fits = new Map();
const bursts = [];
let pieces = [];
let chosen = null;
let hovered = null;
let motes = 0;
let canMove = null;
let settings = { turning: "auto", fallback: "" };
let tally = { tried: 0, stood: 0 };

function report(error) {
  console.error(`[${RESOURCE}] ${error?.stack ?? error}`);
}

function risk(run, otherwise = null) {
  try {
    return run();
  } catch (error) {
    report(error);
    return otherwise;
  }
}

function prepare(next) {
  settings = next;
  canMove = settings.turning === "auto" ? canMove : false;
}

function spawn(path, { x, y, z }, yaw, scale) {
  return path ? risk(() => Blueprints.spawnMesh(path, x, y, z, { yaw, scale }), 0) || 0 : 0;
}

function remove(handle) {
  if (handle) risk(() => Blueprints.destroy(handle));
}

function measure(path, spot) {
  const handle = spawn(path, spot, 0, 1);
  if (!handle) return null;
  const box = risk(() => Blueprints.call(handle, "GetActorBounds", { bOnlyCollidingComponents: false }));
  remove(handle);
  const longest = 2 * Math.max(box?.BoxExtent?.x ?? 0, box?.BoxExtent?.y ?? 0, box?.BoxExtent?.z ?? 0);
  if (!(longest > 1)) return { scale: PLAIN_SCALE, lift: PLAIN_LIFT, isMeasured: false };
  const scale = FIT_CM / longest;
  return { scale, lift: (spot.z - box.Origin.z) * scale, isMeasured: true };
}

function fitOf(model, spot) {
  if (Number.isFinite(model.scale)) return { scale: model.scale, lift: model.lift ?? 0, isMeasured: true };
  if (!fits.has(model.path)) {
    const fit = measure(model.path, spot);
    if (!fit) return null;
    fits.set(model.path, fit);
  }
  const fit = fits.get(model.path);
  return { ...fit, lift: fit.lift + (model.lift ?? 0) };
}

function poseOf(piece) {
  const { spot, fit, model } = piece;
  return {
    at: { x: spot.x, y: spot.y, z: spot.z + (fit.lift + piece.rise) * spot.size },
    yaw: (spot.yaw + (model.turn ?? 0) + piece.turned) % FULL_TURN,
    scale: fit.scale * spot.size,
  };
}

function putUp(piece, model) {
  const fit = fitOf(model, piece.spot);
  if (!fit) return false;
  Object.assign(piece, { model, fit });
  const { at, yaw, scale } = poseOf(piece);
  piece.handle = spawn(model.path, at, yaw, scale);
  return piece.handle !== 0;
}

function shapeKey(piece, part) {
  return `${part}:${piece.key}`;
}

function drawRing(piece) {
  const { x, y, z, size } = piece.spot;
  const colors = { ready: GOLD_SOFT, short: COOL, blocked: COOL, soldOut: ASH };
  const color = piece.id === hovered && piece.id !== chosen ? GOLD : colors[piece.state];
  const center = { x, y, z: z - RING_DROP * size };
  risk(() => Shapes.create(shapeKey(piece, "ring"), { type: "ring", center, radius: RING * 0.72 * size, thickness: 0.35 * size, color }));
}

function drawVeil(piece) {
  const isVeiled = piece.state === "short" || piece.state === "blocked";
  if (!isVeiled) {
    risk(() => Shapes.destroy(shapeKey(piece, "veil")));
    return;
  }
  const { x, y, z, size } = piece.spot;
  risk(() => Shapes.create(shapeKey(piece, "veil"), { type: "sphere", center: { x, y, z }, radius: RING * size, color: null, fill: COOL_VEIL }));
}

function drawOrb(piece) {
  const { x, y, z, size } = piece.spot;
  piece.hasOrb = risk(() => Shapes.create(shapeKey(piece, "orb"), { type: "sphere", center: { x, y, z }, radius: 6 * size, color: null, fill: ORB }), false);
}

function arrive(piece) {
  piece.dueAt = null;
  drawRing(piece);
  if (piece.state === "soldOut") return;
  tally = { ...tally, tried: tally.tried + 1 };
  const hasMesh = putUp(piece, piece.wanted) || putUp(piece, { path: settings.fallback });
  if (hasMesh) tally = { ...tally, stood: tally.stood + 1 };
  else drawOrb(piece);
  drawVeil(piece);
}

function takeDown(piece) {
  remove(piece.handle);
  piece.handle = 0;
  for (const part of ["ring", "veil", "orb"]) risk(() => Shapes.destroy(shapeKey(piece, part)));
}

function dropMark() {
  for (const part of ["outer", "inner", "disc"]) risk(() => Shapes.destroy(`chosen:${part}`));
}

function drawMark(piece) {
  const { x, y, z, size } = piece.spot;
  const center = { x, y, z: z - RING_DROP * size };
  const color = piece.state === "ready" ? GOLD : piece.state === "soldOut" ? ASH : EMBER;
  risk(() => Shapes.create("chosen:outer", { type: "ring", center, radius: RING * 1.15 * size, thickness: 0.7 * size, color }));
  risk(() => Shapes.create("chosen:inner", { type: "ring", center, radius: RING * size, thickness: 0.4 * size, segments: 6, color }));
  risk(() => Shapes.create("chosen:disc", { type: "ring", center, radius: RING * 1.1 * size, thickness: 0.1, color: null, fill: GOLD_DISC }));
}

function find(id) {
  return pieces.find((piece) => piece.id === id && !piece.leaveAt) ?? null;
}

function lay(goods, spots, now) {
  clearPage(now);
  const start = now + pieces.length * LEAVE_MS;
  const fresh = goods.map((good, index) => ({
    id: good.id,
    key: `${good.id}:${now}`,
    wanted: good.model,
    model: good.model,
    state: good.state,
    spot: spots[index],
    fit: null,
    handle: 0,
    rise: 0,
    turned: 0,
    drawnAt: 0,
    dueAt: start + index * ARRIVE_MS,
    leaveAt: null,
  }));
  pieces = [...pieces, ...fresh];
}

function clearPage(now) {
  dropMark();
  chosen = null;
  hovered = null;
  pieces.forEach((piece, index) => {
    piece.leaveAt ??= now + index * LEAVE_MS;
  });
}

function dress(id, { model, state }) {
  const piece = find(id);
  if (!piece || (piece.state === state && piece.wanted === model)) return;
  const isUp = piece.dueAt === null;
  if (isUp) takeDown(piece);
  Object.assign(piece, { wanted: model, model, state, fit: null });
  if (isUp) arrive(piece);
  if (id === chosen) drawMark(piece);
}

function rest(piece) {
  if (!piece.handle || (!piece.rise && !piece.turned)) return;
  Object.assign(piece, { rise: 0, turned: 0 });
  show(piece);
}

function choose(id) {
  if (id === chosen) return;
  const before = find(chosen);
  chosen = id;
  if (before) rest(before);
  const piece = find(id);
  if (!piece) return;
  piece.chosenAt = 0;
  drawMark(piece);
  drawRing(piece);
}

function hover(id) {
  if (id === hovered) return;
  const before = find(hovered);
  hovered = id;
  if (before?.dueAt === null) drawRing(before);
  const piece = find(id);
  if (piece?.dueAt === null) drawRing(piece);
}

function hasMoved(handle, { at, yaw }) {
  const place = Blueprints.call(handle, "K2_GetActorLocation")?.ReturnValue;
  const heading = Blueprints.call(handle, "GetActorForwardVector")?.ReturnValue;
  return Boolean(place && heading) && gap(place, at) < MOVED_EPSILON && gap(heading, forward(yaw)) < HEADING_EPSILON;
}

function move(handle, pose) {
  if (canMove === false) return false;
  const answer = risk(() =>
    Blueprints.call(handle, "K2_SetActorLocationAndRotation", {
      NewLocation: pose.at,
      NewRotation: { x: 0, y: pose.yaw, z: 0 },
      bSweep: false,
      bTeleport: true,
    }),
  );
  if (canMove === null) canMove = Boolean(answer) && risk(() => hasMoved(handle, pose), false);
  return canMove;
}

function show(piece) {
  const pose = poseOf(piece);
  if (move(piece.handle, pose)) return;
  const next = spawn(piece.model.path, pose.at, pose.yaw, pose.scale);
  if (!next) return;
  remove(piece.handle);
  piece.handle = next;
}

function isCreature({ model }) {
  return /\/SK_[^/]*$/.test(model.path);
}

function turnChosen(now) {
  const piece = find(chosen);
  if (!piece?.handle || settings.turning === "off") return;
  if (canMove === false && isCreature(piece)) return;
  if (canMove === false && now - piece.drawnAt < RESPAWN_MS) return;
  piece.chosenAt ||= now;
  const lasted = now - piece.chosenAt;
  const share = Math.min(1, lasted / RISE_MS);
  piece.rise = RISE_CM * share * (2 - share);
  piece.turned = (lasted * TURN_PER_MS) % FULL_TURN;
  piece.drawnAt = now;
  show(piece);
}

function tick(now) {
  for (const piece of pieces) {
    if (piece.leaveAt !== null && piece.leaveAt <= now) takeDown(piece);
    else if (piece.leaveAt === null && piece.dueAt !== null && piece.dueAt <= now) arrive(piece);
  }
  pieces = pieces.filter((piece) => piece.leaveAt === null || piece.leaveAt > now);
  while (bursts.length && bursts[0].endAt <= now) dropFx(bursts.shift().handle);
  turnChosen(now);
}

function dropFx(handle) {
  if (handle) risk(() => Fx.destroy(handle));
}

function burst(id, now) {
  const piece = find(id);
  if (!piece) return;
  const { x, y, z, size } = piece.spot;
  bursts.push({ handle: risk(() => Fx.spawn(BURST, x, y, z, { scale: 0.5 * size }), 0), endAt: now + BURST_MS });
}

function dust(center) {
  if (!motes) motes = risk(() => Fx.spawn(MOTES, center.x, center.y, center.z, { scale: 0.6 }), 0) || 0;
}

function clear() {
  pieces.forEach(takeDown);
  dropMark();
  while (bursts.length) dropFx(bursts.shift().handle);
  dropFx(motes);
  risk(() => Shapes.destroyAll());
  risk(() => Blueprints.destroyAll());
  pieces = [];
  chosen = null;
  hovered = null;
  motes = 0;
  tally = { tried: 0, stood: 0 };
}

function isBare() {
  return tally.tried > 0 && tally.stood === 0 && pieces.every(({ dueAt }) => dueAt === null);
}

function spotOf(id) {
  const piece = find(id);
  return piece ? piece.spot : null;
}

function spots() {
  return pieces.filter(({ leaveAt }) => leaveAt === null).map(({ id, spot }) => ({ ...spot, id }));
}

function fitted(id) {
  const piece = find(id);
  return piece?.fit && piece.handle ? { ...piece.fit, path: piece.model.path } : null;
}

module.exports = { risk, prepare, lay, dress, choose, hover, tick, burst, dust, clear, isBare, spotOf, spots, fitted };
