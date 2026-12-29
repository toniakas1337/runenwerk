// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const Input = Core.service("input", ["lock", "release"]);

const RESOURCE = "rw-societies";
const PAGE = `fw://resources/${RESOURCE}/page/index.html`;
const Z_INDEX = 155;
const INPUT_LOCK = "societies";
const USE_KEY = "f";
const WATCH_MS = 200;
const EXIT_REACH = 250;
const SIGN_BOX = 100;
const SIGN_LIFT = 35;
const PROMPT_LIFT = 45;
const HAND_SIGN = { sizeCm: 32, liftCm: 125, thickness: 1.2 };
const GOLD = { r: 3.2, g: 2.3, b: 0.9, a: 1 };

let view = -1;
let isReady = false;
let isOpen = false;
let isLocked = false;
let opening = null;
let entrance = null;
let exit = null;
let prompted = null;
let handSigns = 0;

function attempt(run) {
  try {
    run();
  } catch (error) {
    console.error(`[${RESOURCE}] ${error?.stack ?? error}`);
  }
}

function lockInput(wanted) {
  if (wanted === isLocked) return;
  if (wanted) Input.lock(RESOURCE, INPUT_LOCK);
  else Input.release(RESOURCE, INPUT_LOCK);
  isLocked = wanted;
}

function pass(name, data) {
  if (isReady && isOpen) Web.emit(view, `${RESOURCE}:${name}`, data ?? {});
}

function hide() {
  if (!isOpen) return;
  attempt(() => pass("close"));
  isOpen = false;
  opening = null;
  attempt(() => Web.hideView(view));
  attempt(() => lockInput(false));
}

function close() {
  if (!isOpen) return;
  hide();
  attempt(() => Events.emitServer(`${RESOURCE}:close`, "{}"));
}

function safe(run) {
  return (...values) => {
    try {
      run(...values);
    } catch (error) {
      console.error(`[${RESOURCE}] ${error?.stack ?? error}`);
      close();
    }
  };
}

function createView() {
  view = Web.createView(PAGE, { visible: false, zIndex: Z_INDEX });
  Web.on(view, "ready", safe(() => {
    isReady = true;
    if (opening) pass("open", opening);
  }));
  Web.on(view, "close", safe(close));
  Web.on(view, "do", safe((order) => {
    if (isOpen && order && typeof order === "object") Events.emitServer(`${RESOURCE}:do`, JSON.stringify(order));
  }));
}

function open(data) {
  if (view < 0) createView();
  opening = data;
  if (!isOpen) {
    isOpen = true;
    lockInput(true);
    Web.showView(view);
    Web.focusView(view);
  }
  pass("open", data);
}

function update(data) {
  if (!isOpen) return;
  opening = { ...opening, view: data.view };
  pass("state", data);
}

function pointOnSign([x, y], base, yaw, sizeCm) {
  const angle = (yaw * Math.PI) / 180;
  const scale = sizeCm / SIGN_BOX;
  return { x: base.x - Math.sin(angle) * x * scale, y: base.y + Math.cos(angle) * x * scale, z: base.z - y * scale };
}

function drawSign(prefix, lines, base, yaw, { sizeCm, thickness, attachTo }) {
  lines.forEach((line, row) => {
    const points = line.map((point) => pointOnSign(point, base, yaw, sizeCm));
    points.slice(1).forEach((to, index) => {
      Shapes.create(`${prefix}:${row}:${index}`, { type: "line", from: points[index], to, thickness, color: GOLD, ...(attachTo === undefined ? {} : { attachTo }) });
    });
  });
}

function eraseSign(prefix) {
  for (const key of Shapes.keys()) if (key.startsWith(`${prefix}:`)) Shapes.destroy(key);
}

function ahead({ x, y, z, yaw }, cm) {
  const angle = (yaw * Math.PI) / 180;
  return { x: x + Math.cos(angle) * cm, y: y + Math.sin(angle) * cm, z };
}

function showEntrance(data) {
  eraseSign("entrance");
  entrance = data.place ? data : null;
  if (!entrance) return;
  const spot = ahead(entrance.place, entrance.aheadCm);
  drawSign("entrance", entrance.lines, { ...spot, z: spot.z + SIGN_LIFT }, entrance.place.yaw, { sizeCm: entrance.sizeCm, thickness: 1.6 });
}

function showExit(data) {
  exit = data.place ? { ...data, reach: EXIT_REACH } : null;
}

function showHandSign({ playerId, lines, showMs, yaw }) {
  handSigns += 1;
  const prefix = `hand${handSigns}`;
  drawSign(prefix, lines, { x: 0, y: 0, z: HAND_SIGN.liftCm }, yaw, { ...HAND_SIGN, attachTo: playerId });
  setTimeout(() => attempt(() => eraseSign(prefix)), showMs);
}

function isInReach({ place, reach }) {
  const me = LocalPlayer.getPosition();
  return Boolean(me) && Math.hypot(me.x - place.x, me.y - place.y, me.z - place.z) <= reach;
}

function watchPrompt() {
  const spot = isOpen ? null : [exit, entrance].find((entry) => entry && isInReach(entry)) ?? null;
  if (spot === prompted) return;
  if (prompted) Hud.hidePrompt();
  if (Boolean(spot) !== Boolean(prompted)) Game.setKeySwallowed(USE_KEY, Boolean(spot));
  prompted = spot;
  if (!spot) return;
  const { x, y, z } = spot.aheadCm ? ahead(spot.place, spot.aheadCm) : spot.place;
  Hud.showPrompt(Key.getLabel(USE_KEY), spot.label, x, y, z + PROMPT_LIFT);
}

function use() {
  if (prompted && !isOpen) Events.emitServer(`${RESOURCE}:use`, "{}");
}

function cleanUp() {
  hide();
  attempt(() => Shapes.destroyAll());
  if (!prompted) return;
  attempt(() => Hud.hidePrompt());
  attempt(() => Game.setKeySwallowed(USE_KEY, false));
}

Key.bind(USE_KEY, () => attempt(use));
setInterval(() => attempt(watchPrompt), WATCH_MS);

Events.on(`${RESOURCE}:open`, safe(open));
Events.on(`${RESOURCE}:state`, safe(update));
Events.on(`${RESOURCE}:settled`, safe((data) => pass("settled", data)));
Events.on(`${RESOURCE}:close`, safe(hide));
Events.on(`${RESOURCE}:entrance`, (data) => attempt(() => showEntrance(data)));
Events.on(`${RESOURCE}:exit`, (data) => attempt(() => showExit(data)));
Events.on(`${RESOURCE}:sign`, (data) => attempt(() => showHandSign(data)));
Events.on("resourceStop", (name) => {
  if (!name || name === RESOURCE) cleanUp();
});
