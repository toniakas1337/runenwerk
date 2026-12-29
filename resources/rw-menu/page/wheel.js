// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const QUARTERS = { directions: [-135, -45, 45, 135], span: 90 };
const FIFTHS = { directions: [-108, -36, 36, 108, 180], span: 72 };
const SIXTHS = { directions: [-120, -60, 0, 60, 120, 180], span: 60 };
const LAYOUTS = [QUARTERS, FIFTHS, SIXTHS];
const SECTION_RUNES = [5, 2, 7, 0, 3, 9];
const SLACK_DEGREES = 8;
const PER_SECTION = 8;
const R_HUB = 86;
const R_RING = 198;
const R_BACK = 140;
const R_FAN = 244;
const R_NAME_TOP = 147;
const R_NAME_BOTTOM = 160;
const FAN_GAP = 52;
const FAN_CENTER = -160;
const FAN_LIMIT = 236;
const LIFT = 7;
const NAME_PX = 19;
const NAME_MARGIN = 5;
const NAME_SPARE = 14;
const ARMED_FROM_PX = 6;

const quarters = shape("g");
const borders = shape("g");
let layout = QUARTERS;
let sections = [];
let fans = [];
let wheelKey = "";
let restSlot = -1;
let activeSlot = -1;
let choice = "";
let startPoint = null;
let isArmed = false;
let isInFan = false;
let wheelUnit = 1;
let wheelRunesAngle = 0;

function tilt(angle, slot) {
  return ((angle - layout.directions[slot] + 540) % 360) - 180;
}

function sideOf(slot) {
  const direction = layout.directions[slot];
  return { isWest: Math.abs(direction) > 90, isBottom: direction > 0 && direction < 180, isMiddle: direction % 180 === 0 };
}

function fanOut(entries, slot) {
  const own = entries.filter((entry) => entry.section === sections[slot].id).slice(0, PER_SECTION);
  const { isWest, isBottom, isMiddle } = sideOf(slot);
  const first = Math.max(-FAN_LIMIT, (isMiddle ? 0 : FAN_CENTER) - ((own.length - 1) * FAN_GAP) / 2);
  return own.map((entry, place) => {
    const up = first + (isBottom ? own.length - 1 - place : place) * FAN_GAP;
    const across = Math.round(Math.sqrt(R_FAN ** 2 - up ** 2));
    const x = isWest ? -across : across;
    const y = isBottom ? -up : up;
    return { entry, x, y, tilt: tilt((Math.atan2(y, x) * 180) / Math.PI, slot) };
  });
}

function rangeOf(rays) {
  const tilts = rays.map((ray) => ray.tilt);
  return [Math.min(...tilts) - SLACK_DEGREES, Math.max(...tilts) + SLACK_DEGREES];
}

function findSection(angle) {
  const distances = sections.map((section, slot) => Math.abs(tilt(angle, slot)));
  return distances.indexOf(Math.min(...distances));
}

function findEntry(slot, angle) {
  const rays = fans[slot] ?? [];
  if (!rays.length) return "";
  const lean = tilt(angle, slot);
  const [from, to] = rangeOf(rays);
  const nearest = rays.reduce((best, ray) => (Math.abs(lean - ray.tilt) < Math.abs(lean - best.tilt) ? ray : best));
  const isInQuarter = Math.abs(lean) <= layout.span / 2;
  return isInQuarter || (lean >= from && lean <= to) ? nearest.entry.id : "";
}

function holds(radius, angle) {
  const rays = fans[activeSlot] ?? [];
  if (!rays.length) return false;
  const [from, to] = rangeOf(rays);
  const lean = tilt(angle, activeSlot);
  if (isInFan) return lean >= from && lean <= to;
  const half = layout.span / 2;
  const share = (radius - R_HUB) / (R_RING - R_HUB);
  return lean >= -half + Math.min(0, Math.max(from, -layout.span) + half) * share && lean <= half + Math.max(0, Math.min(to, layout.span) - half) * share;
}

function buildQuarter(section, slot) {
  const middle = layout.directions[slot] + 90;
  const from = middle - layout.span / 2;
  const to = middle + layout.span / 2;
  const [sx, sy] = polar(middle, LIFT);
  const ends = [from + NAME_MARGIN, to - NAME_MARGIN];
  const curve = sideOf(slot).isBottom ? arcPath(R_NAME_BOTTOM, ends[1], ends[0]) : arcPath(R_NAME_TOP, ends[0], ends[1]);
  const run = shape("textPath", { href: `#track-${slot}`, startOffset: "50%" }, [section.name]);
  const points = fans[slot].map(({ x, y }) => `${x},${y}`).join(" ");
  return [
    shape("path", { id: `track-${slot}`, class: "track", d: curve }),
    setVars(shape("path", { class: "quarter", "data-slot": slot, d: segmentPath(122, 186, from + 2.4, to - 2.4) }), { i: slot, sx, sy }),
    setVars(shape("text", { class: "quarter-name", "text-anchor": "middle", "data-slot": slot }, [run]), { i: slot, sx, sy }),
    shape("polyline", { class: "wheel-thread", "data-slot": slot, pathLength: 1, points }),
  ];
}

function buildFan(rays, slot) {
  const fan = build("ul", sideOf(slot).isWest ? "fan west" : "fan");
  fan.dataset.slot = slot;
  fan.append(...rays.map(({ entry, x, y }, n) => {
    const row = build("li");
    const option = build("span", "choice");
    option.dataset.id = entry.id;
    option.append(build("i", "twinkle"), build("span", "", entry.name));
    row.append(option);
    return setVars(row, { x, y, n });
  }));
  return fan;
}

function buildCloud(section, slot) {
  const { isWest, isBottom, isMiddle } = sideOf(slot);
  const cloud = build("div", "cloud");
  cloud.classList.toggle("west", isWest);
  cloud.classList.toggle("low", isBottom);
  cloud.classList.toggle("middle", isMiddle);
  cloud.dataset.slot = slot;
  return cloud;
}

function buildBorder(direction) {
  return shape("path", { class: "glint", d: glintPath(...polar(direction + 90 + layout.span / 2, 154), 4.6) });
}

function drawRing() {
  byId("ring").append(
    shape("circle", { class: "ground", r: R_RING }),
    circleStroke(R_HUB, 0),
    circleStroke(118, 0),
    circleStroke(190, 1),
    circleStroke(R_RING, 2, "stroke strong"),
    shape("path", { class: "ticks", d: tickPath(3, 190, 193, 196, 5) }),
    borders,
    quarters,
  );
  byId("wheel-runes").firstElementChild.append(runeWreath(102, 20, 0.7));
  byId("needle").append(
    shape("path", { class: "gleam-arc", d: arcPath(R_RING, -11, 11) }),
    shape("path", { class: "tip", d: "M0 -219L6.5 -203L0 -207L-6.5 -203Z" }),
    shape("path", { class: "gem", d: glintPath(0, -226, 3) }),
  );
}

function fitNames() {
  for (const name of quarters.querySelectorAll(".quarter-name")) {
    const radius = sideOf(Number(name.dataset.slot)).isBottom ? R_NAME_BOTTOM : R_NAME_TOP;
    const room = (radius * (layout.span - NAME_SPARE) * Math.PI) / 180;
    const length = name.getComputedTextLength();
    name.style.fontSize = length > room ? `${(NAME_PX * room) / length}px` : "";
  }
}

function turnRunes() {
  wheelRunesAngle += ((((layout.directions[activeSlot] + 90 - wheelRunesAngle) % 360) + 540) % 360) - 180;
  byId("wheel-runes").style.transform = `rotate(${wheelRunesAngle}deg)`;
  byId("hub-rune").firstElementChild.setAttribute("d", RUNES[SECTION_RUNES[activeSlot]]);
}

function drawWheel() {
  const ray = (fans[activeSlot] ?? []).find(({ entry }) => entry.id === choice);
  for (const piece of byId("radial").querySelectorAll("[data-slot]")) piece.classList.toggle("lit", Number(piece.dataset.slot) === activeSlot);
  for (const option of byId("fans").querySelectorAll(".choice")) option.classList.toggle("on", option.dataset.id === choice);
  byId("hub").classList.toggle("lit", activeSlot >= 0 && !ray);
  byId("hub").classList.toggle("chosen", Boolean(ray));
  byId("hub-text").textContent = ray ? ray.entry.name : t("wheel.point");
  if (activeSlot >= 0) turnRunes();
  if (ray) sparkBurst(...centerOf(byId("fans").querySelector(".choice.on .twinkle")), { count: 6, force: 0.6 });
}

function aim(radius, angle) {
  const before = `${activeSlot} ${choice}`;
  if (radius < R_BACK) isInFan = false;
  if (radius < R_HUB) {
    activeSlot = restSlot;
    choice = "";
  } else if (radius < R_RING) {
    if (!holds(radius, angle)) activeSlot = findSection(angle);
    choice = "";
  } else {
    choice = findEntry(activeSlot, angle);
    if (!choice) {
      activeSlot = findSection(angle);
      choice = findEntry(activeSlot, angle);
    }
    isInFan = true;
  }
  if (before !== `${activeSlot} ${choice}`) drawWheel();
}

function track(event) {
  if (byId("wheel").hidden || !sections.length) return;
  if (!isArmed) {
    startPoint = startPoint ?? { x: event.clientX, y: event.clientY };
    isArmed = Math.hypot(event.clientX - startPoint.x, event.clientY - startPoint.y) >= ARMED_FROM_PX;
    if (!isArmed) return;
  }
  const x = (event.clientX - window.innerWidth / 2) / wheelUnit;
  const y = (event.clientY - window.innerHeight / 2) / wheelUnit;
  const angle = (Math.atan2(y, x) * 180) / Math.PI;
  byId("needle").style.transform = `rotate(${angle + 90}deg)`;
  byId("needle").classList.toggle("resting", Math.hypot(x, y) < R_HUB);
  aim(Math.hypot(x, y), angle);
}

function openWheel(data) {
  const wasClosed = byId("wheel").hidden;
  sections = (data.sections || []).slice(0, SIXTHS.directions.length);
  layout = LAYOUTS.find(({ directions }) => directions.length >= sections.length);
  fans = sections.map((section, slot) => fanOut(data.entries || [], slot));
  wheelKey = String(data.key || "").toLowerCase();
  restSlot = sections.findIndex((section) => section.id === data.front);
  activeSlot = restSlot;
  choice = "";
  startPoint = null;
  isArmed = false;
  isInFan = false;
  borders.replaceChildren(...layout.directions.map(buildBorder));
  quarters.replaceChildren(...sections.flatMap(buildQuarter));
  byId("fans").replaceChildren(...fans.map(buildFan));
  byId("clouds").replaceChildren(...sections.map(buildCloud));
  byId("needle").classList.add("resting");
  byId("wheel-notice").textContent = data.notice || "";
  byId("wheel-notice").hidden = !data.notice;
  byId("hall").hidden = true;
  byId("wheel").hidden = false;
  wheelUnit = unit();
  fitNames();
  drawWheel();
  if (!wasClosed) return;
  playIntro(byId("radial"), "short");
  sparkBurst(...centerOf(byId("radial")), { count: 10 });
}

function releaseWheel() {
  if (byId("wheel").hidden) return;
  byId("wheel").hidden = true;
  if (choice) toGame("choice", { id: choice });
  else toGame("close");
}

function cancelWheel() {
  if (byId("wheel").hidden) return;
  byId("wheel").hidden = true;
  toGame("close");
}

function isWheelKey(event) {
  const isLetter = wheelKey.length === 1 && event.keyCode === wheelKey.toUpperCase().charCodeAt(0);
  return isLetter || String(event.key).toLowerCase() === wheelKey;
}

drawRing();

byId("wheel").addEventListener("click", releaseWheel);
byId("wheel").addEventListener("contextmenu", (event) => {
  event.preventDefault();
  cancelWheel();
});
window.addEventListener("mousemove", track);
window.addEventListener("keyup", (event) => {
  if (isWheelKey(event)) releaseWheel();
});
window.addEventListener("keydown", (event) => {
  if (event.key === "Escape") cancelWheel();
});

fromGame("rw-menu:wheel", openWheel);
fromGame("rw-menu:release", releaseWheel);
fromGame("rw-menu:close", () => {
  byId("wheel").hidden = true;
});
