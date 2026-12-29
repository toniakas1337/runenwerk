// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const PER_ROW = 7;
const STEP_DEGREES = 9.3;
const REACH = 170;
const REACH_MIN = 95;
const REACH_GOOD = 150;
const WALL_GAP = 18;
const AHEAD = 32;
const SELF_REACH = 245;
const SELF_REACH_MIN = 170;
const SELF_REACH_GOOD = 220;
const SELF_SHARE = 0.56;
const FOV = 70;
const PICK_CM = 14;

const EYE = {
  offsets: [0, 25, -25, 50, -50, 80, -80, 120, -120, 180],
  pitch: -12,
  single: -5.7,
  upper: -0.6,
  lower: -12.8,
  perPage: PER_ROW * 2,
};
const SELF = {
  offsets: [0, 30, -30, 60, -60, 95, -95, 130, -130, 180],
  pitch: -16,
  single: -15.5,
  upper: -15.5,
  lower: -15.5,
  perPage: PER_ROW,
};

function radians(degrees) {
  return (degrees * Math.PI) / 180;
}

function forward(yaw, pitch = 0) {
  const flat = Math.cos(radians(pitch));
  return { x: Math.cos(radians(yaw)) * flat, y: Math.sin(radians(yaw)) * flat, z: Math.sin(radians(pitch)) };
}

function along(from, direction, distance) {
  return { x: from.x + direction.x * distance, y: from.y + direction.y * distance, z: from.z + direction.z * distance };
}

function gap(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
}

function nearestYaw(from, to) {
  return from + ((((to - from + 180) % 360) + 360) % 360) - 180;
}

function viewOf(name) {
  return name === "self" ? SELF : EYE;
}

function pageCount(amount, view) {
  return Math.max(1, Math.ceil(amount / viewOf(view).perPage));
}

function pageOf(position, view) {
  return Math.floor(position / viewOf(view).perPage);
}

function onPage(goods, page, view) {
  const { perPage } = viewOf(view);
  return goods.slice(page * perPage, (page + 1) * perPage);
}

function rowSlots(amount, frame, row, shift = 0) {
  const pitch = viewOf(frame.view)[row];
  return Array.from({ length: amount }, (_, index) => {
    const yaw = frame.yaw + (index + shift - (amount - 1) / 2) * STEP_DEGREES;
    return { ...along(frame.eye, forward(yaw, pitch), frame.reach), yaw: yaw + 180, row, size: frame.reach / REACH };
  });
}

function slots(amount, frame) {
  if (amount <= PER_ROW) return rowSlots(amount, frame, "single");
  const above = Math.floor(amount / 2);
  const isEven = amount % 2 === 0;
  return [...rowSlots(above, frame, "upper", isEven ? 0.25 : 0), ...rowSlots(amount - above, frame, "lower", isEven ? -0.25 : 0)];
}

function freeArc(eye, yaw, wanted, view, measure) {
  const { single, upper, lower } = viewOf(view);
  const side = ((PER_ROW - 1) / 2) * STEP_DEGREES + 3;
  const rays = [[0, single], [-side, single], [side, single], [0, upper], [0, lower]];
  return Math.min(...rays.map(([turn, pitch]) => measure(eye, along(eye, forward(yaw + turn, pitch), wanted + WALL_GAP)) - WALL_GAP));
}

function eyeFrame(head, yaw, measure) {
  const eye = along(head, forward(yaw), AHEAD);
  if (measure(head, along(head, forward(yaw), AHEAD + WALL_GAP)) < AHEAD + WALL_GAP - 1) return null;
  const reach = Math.min(REACH, freeArc(eye, yaw, REACH, "eye", measure));
  return { view: "eye", eye, yaw, reach, isGood: reach >= REACH_GOOD, isEnough: reach >= REACH_MIN };
}

function selfFrame(head, yaw, measure) {
  const away = Math.min(SELF_REACH, measure(head, along(head, forward(yaw), SELF_REACH + WALL_GAP)) - WALL_GAP);
  const eye = along(head, forward(yaw), away);
  const wanted = away * SELF_SHARE;
  const reach = Math.min(wanted, freeArc(eye, yaw + 180, wanted, "self", measure));
  const isClear = reach >= wanted - 1;
  return { view: "self", eye, yaw: yaw + 180, reach, isGood: isClear && away >= SELF_REACH_GOOD, isEnough: isClear && away >= SELF_REACH_MIN };
}

function findFrame(head, yaw, view, measure) {
  const read = view === "self" ? selfFrame : eyeFrame;
  let best = null;
  for (const offset of viewOf(view).offsets) {
    const frame = read(head, yaw + offset, measure);
    if (!frame?.isEnough) continue;
    if (frame.isGood) return frame;
    if (!best || frame.reach > best.reach) best = frame;
  }
  return best;
}

function shotOf(frame) {
  return { position: frame.eye, rotation: { pitch: viewOf(frame.view).pitch, yaw: frame.yaw, roll: 0 }, lens: { fov: FOV } };
}

function pick(ray, spots) {
  let best = null;
  for (const spot of spots) {
    const to = { x: spot.x - ray.origin.x, y: spot.y - ray.origin.y, z: spot.z - ray.origin.z };
    const depth = to.x * ray.dir.x + to.y * ray.dir.y + to.z * ray.dir.z;
    if (depth <= 0) continue;
    const miss = gap(spot, along(ray.origin, ray.dir, depth));
    if (miss <= PICK_CM * spot.size && (!best || miss < best.miss)) best = { id: spot.id, miss };
  }
  return best?.id ?? null;
}

module.exports = { forward, along, gap, nearestYaw, pageCount, pageOf, onPage, slots, findFrame, shotOf, pick };
