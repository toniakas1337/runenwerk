// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const BULB = "M40 19H80C93 19 101 38 101 57C101 80 65 84 62.6 100C65 116 101 120 101 143C101 162 93 181 80 181H40C27 181 19 162 19 143C19 120 55 116 57.4 100C55 84 19 80 19 57C19 38 27 19 40 19Z";
const GRAIN = "M60 97L62.2 100L60 103L57.8 100Z";
const BULB_FLOOR = 181;
const BULB_NECK = 100;
const BULB_LEFT = 19;
const BULB_RIGHT = 101;
const BULB_CENTER = 60;
const SAND_HEIGHT = 62;
const SAND_MIN = 7;
const REST_TOP = 82;
const FULL = 1.04;

function buildFrame() {
  return shape("g", { class: "frame" }, [
    shape("rect", { x: 2, y: 3, width: 116, height: 7, rx: 3.5 }),
    shape("path", { class: "shade", d: "M12 10H108L96 19H24Z" }),
    shape("path", { class: "pillar", d: "M9 10V190M111 10V190" }),
    ...[9, 111].flatMap((x) => [
      shape("circle", { cx: x, cy: 100, r: 4 }),
      shape("circle", { cx: x, cy: 44, r: 2.6 }),
      shape("circle", { cx: x, cy: 156, r: 2.6 }),
    ]),
    shape("path", { class: "shade", d: "M24 181H96L108 190H12Z" }),
    shape("rect", { x: 2, y: 190, width: 116, height: 7, rx: 3.5 }),
  ]);
}

function buildGems(id) {
  return shape("pattern", { id, width: 9, height: 9, patternUnits: "userSpaceOnUse", patternTransform: "rotate(17)" }, [
    shape("rect", { class: "gem-deep", width: 9, height: 9 }),
    shape("path", { class: "gem", d: "M4.5 .5L8.5 4.5L4.5 8.5L.5 4.5Z" }),
    shape("path", { class: "gem-light", d: "M4.5 .5L8.5 4.5H.5Z" }),
  ]);
}

function buildSand(gems, height) {
  const top = BULB_FLOOR - height;
  const fill = `url(#${gems})`;
  const rest = `M${BULB_LEFT} ${REST_TOP}Q${BULB_CENTER} ${REST_TOP + 12} ${BULB_RIGHT} ${REST_TOP}V${BULB_NECK}H${BULB_LEFT}Z`;
  const heap = `M${BULB_LEFT} ${BULB_FLOOR}V${top + 8}Q${BULB_CENTER} ${top - 9} ${BULB_RIGHT} ${top + 8}V${BULB_FLOOR}Z`;
  return [
    shape("rect", { class: "glass-ground", x: 17, y: 17, width: 86, height: 166 }),
    shape("path", { fill, d: rest }),
    ...[0, 1, 2].map((k) => setVars(shape("path", { class: "grain", d: GRAIN }), { k })),
    shape("path", { class: "heap", fill, d: heap }),
    setVars(shape("circle", { class: "flash", cx: 49, cy: BULB_FLOOR - Math.round(height * 0.35), r: 1.5 }), { k: 0 }),
    setVars(shape("circle", { class: "flash", cx: 72, cy: BULB_FLOOR - Math.round(height * 0.6), r: 1.3 }), { k: 1 }),
  ];
}

function sandHeight(points, highest) {
  if (points <= 0 || highest <= 0) return 0;
  return Math.max(SAND_MIN, Math.round((points / (highest * FULL)) * SAND_HEIGHT));
}

function buildHourglass(index, points, highest) {
  const height = sandHeight(points, highest);
  const bulb = `bulb-${index}`;
  const gems = `gems-${index}`;
  const hourglass = shape("svg", { class: "hourglass", viewBox: "0 0 120 200", "aria-hidden": "true" }, [
    shape("defs", {}, [shape("clipPath", { id: bulb }, [shape("path", { d: BULB })]), buildGems(gems)]),
    buildFrame(),
    shape("g", { "clip-path": `url(#${bulb})` }, buildSand(gems, height)),
    shape("path", { class: "glass-edge", d: BULB }),
    shape("path", { class: "reflection", d: "M27 40C25 54 29 68 39 77" }),
    shape("path", { class: "reflection", d: "M27 160C25 146 30 132 40 123" }),
  ]);
  return setVars(hourglass, { rise: `${height}px`, fall: `${BULB_FLOOR - height - 97}px` });
}
