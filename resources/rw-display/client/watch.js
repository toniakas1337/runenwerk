// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const { gap } = require("./math.js");

const MOVED_CM = 70;
const HURT_MIN = 1;
const ALARMING = ["challenged", "duel"];

let duel = "idle";
let start = null;

function readBody() {
  return { health: LocalPlayer.stateInfo.getHealth(), position: LocalPlayer.getPosition(), level: World.currentLevelName() };
}

function obstacle() {
  if (!World.isReady() || !LocalPlayer.getPosition()) return "loading";
  if (LocalPlayer.stateInfo.isDead()) return "downed";
  if (Broom.state()?.mountedOrTransitioning) return "mounted";
  if (LocalPlayer.isInAir()) return "air";
  return ALARMING.includes(duel) ? "duel" : "";
}

function begin() {
  start = readBody();
}

function end() {
  start = null;
}

function trouble() {
  if (!start) return "";
  if (!World.isReady() || !LocalPlayer.getPosition()) return "loading";
  if (LocalPlayer.stateInfo.isDead()) return "downed";
  if (Broom.state()?.mountedOrTransitioning) return "mounted";
  const now = readBody();
  if (now.level !== start.level) return "travel";
  if (gap(now.position, start.position) > MOVED_CM) return "moved";
  const isHurt = Number.isFinite(start.health) && Number.isFinite(now.health) && start.health - now.health >= HURT_MIN;
  return isHurt ? "hit" : "";
}

function noteDuel(state) {
  const wasCalm = !ALARMING.includes(duel);
  duel = String(state ?? "idle");
  return wasCalm && ALARMING.includes(duel);
}

module.exports = { obstacle, begin, end, trouble, noteDuel };
