// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const TICK_MS = 250;
const SECOND_MS = 1000;
const RING = 80;
const INNER_RING = 66;
const WREATH_RADIUS = 99;
const WREATH_RUNES = 28;
const WREATH_SCALE = 0.5;
const GREEN = "--rw-green-rgb";
const NAME_ROOM = 24;
const NAME_SMALLEST = 0.55;
const CONDITIONS = ["downed", "weak"];
const HINTS = ["near", "helping"];

const deadlineArc = shape("circle", { class: "deadline", r: RING, pathLength: 1, transform: "rotate(-90)" });
const aidArc = shape("circle", { class: "aid", r: INNER_RING, pathLength: 1, transform: "rotate(-90)" });

let condition = null;
let hint = null;
let ticker = 0;

function formatTime(ms) {
  const seconds = Math.max(0, Math.ceil(ms / SECOND_MS));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

function readShare(until, duration) {
  return duration > 0 ? Math.max(0, Math.min(1, (until - Date.now()) / duration)) : 0;
}

function fillArc(arc, share) {
  arc.style.strokeDashoffset = (1 - share).toFixed(4);
}

function write(id, text) {
  const box = byId(id);
  if (box.textContent !== text) box.textContent = text;
}

function drawDowned() {
  const remaining = condition.until - Date.now();
  write("clock", formatTime(remaining));
  write("destination", t(remaining > 0 ? "downed.until" : "downed.soon"));
  write("advice", condition.helper ? t("downed.helper", { name: condition.helper }) : t("downed.advice", { potion: condition.potion }));
  byId("disc").dataset.help = condition.helper ? "1" : "0";
  fillArc(deadlineArc, readShare(condition.until, condition.duration));
  fillArc(aidArc, condition.helper ? 1 - readShare(condition.helpUntil, condition.helpDuration) : 0);
}

function drawWeakness() {
  write("grace", t("weak.remaining", { time: formatTime(condition.until - Date.now()) }));
  fillArc(byId("supply"), readShare(condition.until, condition.duration));
}

function tick() {
  if (condition && condition.kind === "downed") drawDowned();
  if (condition && condition.kind === "weak") drawWeakness();
  if (hint && hint.kind === "helping") sparkTrail(...centerOf(document.querySelector("#fuse .twinkle")), GREEN);
}

function runTicker() {
  clearInterval(ticker);
  ticker = 0;
  tick();
  if (condition || (hint && hint.kind === "helping")) ticker = setInterval(tick, TICK_MS);
}

function readCondition(data) {
  if (!CONDITIONS.includes(data.kind)) return null;
  const now = Date.now();
  const helpDuration = Number(data.helpRemaining) || 0;
  return {
    kind: data.kind,
    until: now + (Number(data.remaining) || 0),
    duration: Number(data.duration) || Number(data.remaining) || 0,
    potion: String(data.potion || t("potionFallback")),
    helper: String(data.helper || ""),
    helpUntil: now + helpDuration,
    helpDuration,
  };
}

function takeCondition(data) {
  if (data.texts) setTexts(data.locale, data.texts);
  const before = condition;
  condition = readCondition(data);
  const isDown = Boolean(condition) && condition.kind === "downed";
  const wasDown = Boolean(before) && before.kind === "downed";
  byId("veil").hidden = !isDown;
  byId("downed").hidden = !isDown;
  byId("weak").hidden = !condition || condition.kind !== "weak";
  if (isDown && !wasDown) playIntro(byId("disc"), "long");
  if (isDown && condition.helper && !(wasDown && before.helper)) sparkBurst(...centerOf(byId("disc")), { count: 46, force: 3, color: GREEN });
  if (!isDown && wasDown) clearSparks();
  runTicker();
}

function buildLine() {
  if (hint.kind === "helping") return [t("help.stay")];
  if (hint.reason) return [hint.reason];
  if (hint.key) return [build("kbd", "", hint.key), t("help.action")];
  return [t("help.menu")];
}

function readHint(data) {
  if (!HINTS.includes(data.kind)) return null;
  return {
    kind: data.kind,
    name: String(data.name || ""),
    reason: String(data.reason || ""),
    key: String(data.key || ""),
    remaining: Math.max(0, Number(data.remaining) || 0),
  };
}

function takeHint(data) {
  if (data.texts) setTexts(data.locale, data.texts);
  const card = byId("help");
  hint = readHint(data);
  card.hidden = !hint;
  if (hint) {
    card.dataset.kind = hint.kind;
    write("occasion", t(hint.kind === "helping" ? "help.helping" : "help.near"));
    setVars(byId("name"), { scale: round(Math.max(NAME_SMALLEST, Math.min(1, NAME_ROOM / Math.max(1, hint.name.length)))) }).textContent = hint.name;
    byId("line").replaceChildren(...buildLine());
    setVars(card, { duration: `${hint.remaining}ms` });
    playIntro(card, "short");
  }
  runTicker();
}

byId("circles").append(runeWreath(WREATH_RADIUS, WREATH_RUNES, WREATH_SCALE), rim(RING), deadlineArc, aidArc);
fromGame("rw-combat:condition", takeCondition);
fromGame("rw-combat:help", takeHint);
loadFonts();

toGame("ready");
