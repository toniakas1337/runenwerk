// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const FUSE_RADIUS = 86;
const CUP_MARK_RADIUS = 76;
const FUSE_START = 20;
const FUSE_LENGTH = 320;
const FUSE_GROW_MS = 1400;
const FUSE_SPARK_MS = 90;

let fuseTimer = 0;

function fusePath(length) {
  const [ax, ay] = polar(FUSE_START, FUSE_RADIUS);
  const [bx, by] = polar(FUSE_START + length, FUSE_RADIUS);
  return `M${ax} ${ay}A${FUSE_RADIUS} ${FUSE_RADIUS} 0 ${length > 180 ? 1 : 0} 1 ${bx} ${by}`;
}

function stopFuse() {
  window.clearInterval(fuseTimer);
  fuseTimer = 0;
}

function burnFuse(share) {
  stopFuse();
  const burnt = shape("path", { class: "burnt", d: fusePath(1) });
  const ember = shape("circle", { class: "ember", r: 3 });
  byId("fuse").replaceChildren(rim(100), shape("path", { class: "cord", d: fusePath(FUSE_LENGTH) }), burnt, ember);
  const goal = Math.max(2, FUSE_LENGTH * Math.min(1, Math.max(0, share)));
  const since = Date.now();
  const paint = () => {
    const part = isReducedMotion ? 1 : Math.min(1, (Date.now() - since) / FUSE_GROW_MS);
    const length = goal * (1 - (1 - part) ** 3);
    const [cx, cy] = polar(FUSE_START + length, FUSE_RADIUS);
    burnt.setAttribute("d", fusePath(length));
    ember.setAttribute("cx", cx);
    ember.setAttribute("cy", cy);
    sparkTrail(...centerOf(ember));
  };
  paint();
  fuseTimer = window.setInterval(paint, FUSE_SPARK_MS);
}

function showCupsLeft(done, cups) {
  stopFuse();
  const step = FUSE_LENGTH / cups;
  const marks = Array.from({ length: cups }, (slot, n) => {
    const [cx, cy] = polar(FUSE_START + step * (n + 0.5), CUP_MARK_RADIUS);
    return shape("circle", { class: n < done ? "cup-mark clean" : "cup-mark", cx, cy, r: 2.8 });
  });
  byId("fuse").replaceChildren(rim(100), ...marks);
}
