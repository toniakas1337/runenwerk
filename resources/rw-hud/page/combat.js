// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const GAUGE = { inner: 134, outer: 151, from: -138, to: 138 };
const SECTOR = { inner: 49, outer: 128, half: 43.4, middle: 89, scale: 1.3 };
const LABEL = { turn: 31, radius: 111, drop: 9 };
const SWEEP_MS = isReducedMotion ? 1000 : 200;
const FRESH_MS = 360;
const SWITCH_MS = 420;
const ALARM_MS = 900;
const SHORT_TOTAL_S = 1;
const LONG_S = 100;
const SETS = ["I", "II", "III", "IV"];
const METAL = {
  damage: ["#903a30", "#5d2929"],
  control: ["#8f7430", "#5c4c28"],
  force: ["#5a4d9a", "#3b3569"],
  utility: ["#2b716d", "#1f4b4e"],
  dark: ["#6c2c5e", "#472144"],
  neutral: ["#5d687d", "#3d4657"],
};
const PLACE_SIDES = ["left", "right", "bottom", "size"];

const combat = byId("combat");
let layout = null;
let figures = { spells: null, health: null, potions: null };
let sectors = [];
let sweep = null;
let wasLow = false;

function band(inner, outer, from, to) {
  const large = to - from > 180 ? 1 : 0;
  return `M${polar(from, outer).join(" ")}A${outer} ${outer} 0 ${large} 1 ${polar(to, outer).join(" ")}L${polar(to, inner).join(" ")}A${inner} ${inner} 0 ${large} 0 ${polar(from, inner).join(" ")}Z`;
}

function line(angle, inner, outer) {
  return `M${polar(angle, inner).join(" ")}L${polar(angle, outer).join(" ")}`;
}

function label(className, x, y) {
  return shape("text", { class: className, x, y });
}

function write(el, text) {
  if (el.textContent !== String(text)) el.textContent = text;
}

function carveRunes(radius, count) {
  return Array.from({ length: count }, (_, i) =>
    shape("path", {
      class: "carved",
      d: RUNES[(i * 5 + 3) % RUNES.length],
      transform: `rotate(${(360 / count) * i}) translate(-4.6 ${-radius - 6.3}) scale(.575)`,
    }),
  );
}

function buildMetals() {
  return shape(
    "defs",
    {},
    Object.entries(METAL).map(([kind, [bright, dim]]) =>
      shape("radialGradient", { id: `metal-${kind}`, gradientUnits: "userSpaceOnUse", cx: 0, cy: 0, r: SECTOR.outer }, [
        shape("stop", { offset: ".36", style: "stop-color: var(--rw-hud-plate-core)" }),
        shape("stop", { offset: ".7", "stop-color": bright }),
        shape("stop", { offset: "1", "stop-color": dim }),
      ]),
    ),
  );
}

function buildSector(position) {
  const middle = position * 90;
  const [x, y] = polar(middle, SECTOR.middle);
  const [keyX, keyY] = polar(middle - LABEL.turn, LABEL.radius);
  const outline = shape("path", { class: "plate", d: band(SECTOR.inner, SECTOR.outer, middle - SECTOR.half, middle + SECTOR.half) });
  const sign = shape("g", { class: "sign" });
  const shade = shape("path", { class: "shade" });
  const edge = shape("path", { class: "edge" });
  const seconds = label("seconds outlined", x, y + 16);
  const key = label("number outlined hint", keyX, keyY + LABEL.drop);
  const cross = shape("path", { class: "cross", d: `M${x - 6.4} ${y - 6.4}L${x + 6.4} ${y + 6.4}M${x + 6.4} ${y - 6.4}L${x - 6.4} ${y + 6.4}` });
  const root = shape("g", { class: "sector empty" }, [
    outline,
    cross,
    shape("g", { transform: `translate(${x} ${y}) scale(${SECTOR.scale})` }, [sign]),
    shade,
    edge,
    seconds,
    key,
  ]);
  return { root, outline, sign, shade, edge, seconds, key, middle, spell: null, cooldown: null, ends: 0 };
}

function buildGauge() {
  const { inner, outer, from, to } = GAUGE;
  const quarters = [0.25, 0.5, 0.75].map((share) => line(from + (to - from) * share, inner, outer));
  return shape("g", { id: "gauge" }, [
    shape("path", { class: "trough", d: band(inner, outer, from, to) }),
    shape("path", { id: "health-deep" }),
    shape("path", { id: "health-bright" }),
    shape("path", { class: "quarters", d: quarters.join("") }),
    shape("path", { id: "health-mark" }),
  ]);
}

function buildHub() {
  return shape("g", { id: "hub" }, [
    shape("circle", { class: "well", r: 44 }),
    ...SETS.map((_, i) => shape("path", { class: "set-mark", d: arcPath(37, i * 90 - 34, i * 90 + 34) })),
    shape("g", { id: "set-sign" }, [setId(label("set", 0, 7), "set")]),
    setId(label("key hint", 0, 24), "set-keys"),
  ]);
}

function setId(el, id) {
  el.id = id;
  return el;
}

function buildFlask() {
  return shape("g", { id: "flask" }, [
    shape("path", { class: "glass-body", d: "M-5 -22H5V-10C13 -7 17 0 17 7C17 17 9 23 0 23C-9 23 -17 17 -17 7C-17 0 -13 -7 -5 -10Z" }),
    shape("path", { class: "potion", d: "M-14 5C-8 2 -4 8 2 5C7 2.6 11 4 14 5C14.6 15 8 20 0 20C-8 20 -14.6 15 -14 5Z" }),
    shape("path", { class: "glass-gleam", d: "M-8 9C-7 13 -5 15 -2 16" }),
    shape("path", { class: "cork", d: "M-6 -27H6V-21H-6Z" }),
  ]);
}

function buildSupplies() {
  return shape("g", { id: "supplies" }, [
    shape("path", { class: "well", d: "M-86 119C-60 140 60 140 86 119L104 156C60 184 -60 184 -104 156Z" }),
    setId(label("health-number", 0, 164), "health-plate"),
    shape("g", { id: "potions" }, [buildFlask(), setId(label("count", 0, 0), "potion-count"), setId(label("key hint", 0, -2), "potion-key")]),
  ]);
}

function buildDevice() {
  sectors = SETS.map((_, position) => buildSector(position));
  combat.querySelector("svg").replaceChildren(
    buildMetals(),
    shape("circle", { class: "face", r: 154 }),
    shape("circle", { class: "groove", r: 168.5 }),
    shape("circle", { class: "shine", r: 154.5 }),
    ...carveRunes(162, 36),
    buildGauge(),
    shape("circle", { class: "inner-rim", r: 141 }),
    shape("g", { id: "sectors" }, sectors.map(({ root }) => root)),
    buildHub(),
    setId(label("health-number", 0, 22), "health-large"),
    buildSupplies(),
  );
}

function buildFrames() {
  byId("map-ring").querySelector("svg").append(
    shape("circle", { class: "groove", r: 100.5 }),
    shape("circle", { class: "groove", r: 119.5 }),
    shape("circle", { class: "shine", r: 103 }),
    ...carveRunes(111, 24),
  );
  byId("tool-frame").querySelector("svg").append(
    shape("path", { class: "bar", d: "M0 -41L41 0L0 41L-41 0Z" }),
    shape("path", { class: "groove", d: "M0 -45.4L45.4 0L0 45.4L-45.4 0Z" }),
    shape("path", { class: "shine", d: "M0 -37L37 0L0 37L-37 0Z" }),
  );
}

function place(el, spot) {
  for (const side of PLACE_SIDES) {
    const value = spot[side] === undefined ? "" : `${spot[side] * 100}rem`;
    if (side === "size") Object.assign(el.style, { width: value, height: value });
    else el.style[side] = value;
  }
}

function leftOf({ cooldown, ends }) {
  if (!cooldown) return 0;
  return cooldown.paused ? cooldown.remaining : Math.max(0, (ends - Date.now()) / 1000);
}

function formatSeconds(left) {
  const seconds = Math.ceil(left);
  return seconds < LONG_S ? String(seconds) : `${Math.floor(seconds / 60)}:${twoDigits(seconds % 60)}`;
}

function drawCooldown(sector) {
  const left = leftOf(sector);
  const isCooling = left > 0;
  sector.root.classList.toggle("cooling", isCooling);
  sector.root.classList.toggle("paused", isCooling && sector.cooldown.paused);
  sector.root.classList.toggle("long", isCooling && left > LONG_S - 1);
  write(sector.seconds, isCooling && sector.cooldown.total >= SHORT_TOTAL_S ? formatSeconds(left) : "");
  if (!isCooling) return;
  const radius = SECTOR.inner + (SECTOR.outer - SECTOR.inner) * (1 - Math.min(1, left / sector.cooldown.total));
  const [from, to] = [sector.middle - SECTOR.half, sector.middle + SECTOR.half];
  sector.shade.setAttribute("d", band(SECTOR.inner, radius, from, to));
  sector.edge.setAttribute("d", arcPath(radius, from, to));
}

function runSweep() {
  for (const sector of sectors) {
    if (!sector.cooldown || sector.cooldown.paused) continue;
    drawCooldown(sector);
    if (leftOf(sector) > 0) continue;
    sector.cooldown = null;
    replay(sector.sign, "fresh", FRESH_MS);
  }
  steerSweep();
}

function steerSweep() {
  const isRunning = !combat.hidden && sectors.some(({ cooldown }) => cooldown && !cooldown.paused);
  if (isRunning === (sweep !== null)) return;
  clearInterval(sweep);
  sweep = isRunning ? setInterval(runSweep, SWEEP_MS) : null;
}

function drawSector(sector, slot) {
  const spell = slot?.spell ?? null;
  const isSameSpell = spell === sector.spell;
  if (!isSameSpell) {
    const glyph = spell ? findGlyph(spell) : null;
    sector.spell = spell;
    sector.root.setAttribute("class", glyph ? `sector ${glyph.kind}` : "sector empty");
    sector.sign.replaceChildren(...(glyph ? drawGlyph(glyph) : []));
  }
  const wasCooling = sector.cooldown !== null;
  sector.cooldown = slot?.cooldown ?? null;
  sector.ends = sector.cooldown ? Date.now() + sector.cooldown.remaining * 1000 : 0;
  drawCooldown(sector);
  if (wasCooling && isSameSpell && spell && !sector.cooldown) replay(sector.sign, "fresh", FRESH_MS);
}

function drawSpells(before) {
  const { spells } = figures;
  if (!spells) return;
  sectors.forEach((sector, position) => drawSector(sector, spells.slots[layout.order[position] - 1]));
  combat.querySelectorAll(".set-mark").forEach((mark, i) => mark.classList.toggle("active", i === spells.set));
  write(byId("set"), SETS[spells.set]);
  if (before.spells && before.spells.set !== spells.set) replay(byId("set-sign"), "switched", SWITCH_MS);
}

function drawHealth() {
  const { health } = figures;
  if (!health) return;
  const share = Math.min(1, health.now / health.max);
  const { inner, outer, from, to } = GAUGE;
  const level = from + (to - from) * share;
  const isLow = share <= layout.lowHealth;
  byId("health-deep").setAttribute("d", share > 0 ? band(inner + 1.5, outer - 1.5, from, level) : "");
  byId("health-bright").setAttribute("d", share > 0.01 ? band(inner + 5, outer - 3, from + 0.8, level) : "");
  byId("health-mark").setAttribute("d", line(level, inner - 5, outer + 5));
  write(byId("health-plate"), health.now);
  write(byId("health-large"), health.now);
  combat.classList.toggle("low", isLow);
  if (isLow && !wasLow) replay(byId("gauge"), "alarmed", ALARM_MS);
  wasLow = isLow;
}

function arrange() {
  const hasSpells = Boolean(figures.spells);
  const hasHealth = Boolean(figures.health);
  const hasPotions = hasHealth && figures.potions !== null;
  const isAlone = hasHealth && !hasSpells;
  combat.classList.toggle("no-spells", !hasSpells);
  combat.classList.toggle("no-health", !hasHealth);
  combat.classList.toggle("no-potions", !hasPotions);
  combat.classList.toggle("no-supplies", !hasHealth || (isAlone && !hasPotions));
  combat.classList.toggle("no-hints", !shows("hints"));
  place(combat, isAlone ? layout.healthOnly : hasHealth ? layout.device : layout.spellsOnly);
  write(byId("potion-count"), hasPotions ? figures.potions : "");
  combat.classList.toggle("no-potion-left", hasPotions && figures.potions === 0);
}

function drawHints() {
  sectors.forEach((sector, position) => write(sector.key, layout.keys.slots[layout.order[position] - 1]));
  write(byId("set-keys"), layout.keys.sets);
  write(byId("potion-key"), layout.keys.potion);
}

function drawFrames() {
  byId("map-ring").hidden = !layout?.map.ring || !shows("map");
  byId("tool-frame").hidden = !layout?.tool.frame || !shows("on");
  if (!layout) return;
  place(byId("map-ring"), layout.map);
  place(byId("tool-frame"), layout.tool);
}

function drawCombat(before) {
  if (layout && (figures.spells || figures.health)) {
    arrange();
    drawSpells(before);
    drawHealth();
    combat.hidden = false;
  } else {
    combat.hidden = true;
    wasLow = false;
  }
  steerSweep();
}

buildDevice();
buildFrames();

fromGame("rw-hud:state", (data) => {
  layout = data.combat ?? null;
  if (layout) drawHints();
  drawFrames();
  drawCombat(figures);
});
fromGame("rw-hud:combat", ({ number, spells, health, potions }) => {
  const before = figures;
  figures = { spells: spells ?? null, health: health ?? null, potions: potions ?? null };
  drawCombat(before);
  toGame("drawn", { number, spells: !combat.hidden && figures.spells !== null, health: !combat.hidden && figures.health !== null });
});
fromGame("rw-hud:display", () => {
  combat.classList.toggle("no-hints", !shows("hints"));
  drawFrames();
});

toGame("ready");
