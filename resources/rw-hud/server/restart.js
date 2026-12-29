// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const fs = require("node:fs");
const path = require("node:path");

const Core = Imports.get("rw-core").core;
const Characters = Core.service("characters");
const Permissions = Core.service("permissions");

const RESOURCE = "rw-hud";
const FILE = path.join(process.cwd(), "data", "rw-restart.json");
const INTERVAL_MS = 5000;
const MINUTE_MS = 60000;
const LONGEST_DELAY_MIN = 180;
const LONGEST_REASON = 140;
const MARKS_MIN = [30, 15, 10, 5, 3, 1];
const OVERDUE_MS = 120000;
const COLOR = 0x8fc4ffff;

const Locale = Core.locale(RESOURCE);

let plan = null;
let fileProblem = "";

function say(text) {
  Chat.sendToAll(text, { author: Core.serverName(), color: COLOR });
}

function shorten(text) {
  return String(text ?? "").replace(/\s+/g, " ").trim().slice(0, LONGEST_REASON);
}

function defaultReason() {
  return Locale.text("restart.defaultReason");
}

function maintenanceText() {
  return Locale.text("restart.maintenance");
}

function rangeText() {
  return Locale.text("restart.range", { max: LONGEST_DELAY_MIN });
}

function pack() {
  return JSON.stringify(plan ? { remaining: Math.max(0, plan.at - Date.now()), reason: plan.reason } : {});
}

function schedule(at, reason, source) {
  const remaining = at - Date.now();
  plan = { at, reason, source, marks: MARKS_MIN.filter((mark) => mark * MINUTE_MS < remaining), isDue: false };
  say(Locale.plural("restart.announced", Math.ceil(remaining / MINUTE_MS), { reason }));
  Events.emitAllClients("rw-hud:restart", pack());
  console.info(`[${RESOURCE}] Restart scheduled for ${new Date(at).toISOString()} (${source}): ${reason}`);
}

function drop() {
  plan = null;
  Events.emitAllClients("rw-hud:restart", pack());
}

function callOff() {
  drop();
  say(Locale.text("restart.cancelled"));
  console.info(`[${RESOURCE}] Restart cancelled`);
}

function readFile() {
  let raw;
  try {
    raw = fs.readFileSync(FILE, "utf8");
  } catch (err) {
    if (err.code !== "ENOENT") note(`${FILE} cannot be read: ${err.message}`);
    return null;
  }
  try {
    const data = JSON.parse(raw);
    const at = Number(data.at);
    if (!Number.isFinite(at)) throw new Error("at is missing");
    fileProblem = "";
    return { at, reason: shorten(data.reason) || defaultReason() };
  } catch (err) {
    note(`${FILE} is unusable: ${err.message}`);
    return null;
  }
}

function note(problem) {
  if (problem === fileProblem) return;
  fileProblem = problem;
  console.warn(`[${RESOURCE}] ${problem}`);
}

function removeFile() {
  try {
    fs.rmSync(FILE, { force: true });
  } catch (err) {
    note(`${FILE} cannot be deleted: ${err.message}`);
  }
}

function syncFile() {
  const file = readFile();
  const now = Date.now();
  if (file && Characters.sessions().length === 0) {
    removeFile();
    if (plan?.source === "file") plan = null;
    console.info(`[${RESOURCE}] Nobody is online, the restart can come at once`);
    return;
  }
  if (file && file.at > now && (plan?.source !== "file" || plan.at !== file.at)) {
    schedule(file.at, file.reason, "file");
    return;
  }
  if (plan?.source !== "file") return;
  if (!file && plan.at > now) callOff();
  else if (!file || now - plan.at > OVERDUE_MS) drop();
}

function countDown() {
  if (!plan || plan.isDue) return;
  const remaining = plan.at - Date.now();
  if (remaining <= 0) {
    plan = { ...plan, isDue: true };
    say(Locale.text("restart.now"));
    if (plan.source === "game") shutDown();
    return;
  }
  const reached = plan.marks.filter((mark) => remaining <= mark * MINUTE_MS);
  if (!reached.length) return;
  plan = { ...plan, marks: plan.marks.filter((mark) => !reached.includes(mark)) };
  say(Locale.plural("restart.mark", Math.min(...reached)));
}

function shutDown() {
  console.info(`[${RESOURCE}] The server shuts down for the scheduled restart`);
  try {
    process.kill(process.pid, "SIGTERM");
  } catch (err) {
    console.error(`[${RESOURCE}] The server cannot be shut down from the game: ${err.message}`);
    say(Locale.text("restart.stuck"));
  }
}

function setRestart(minutes, reason) {
  if (plan?.source === "file") return maintenanceText();
  if (!Number.isInteger(minutes) || minutes < 1 || minutes > LONGEST_DELAY_MIN) return rangeText();
  schedule(Date.now() + minutes * MINUTE_MS, shorten(reason) || defaultReason(), "game");
  return "";
}

function cancelRestart() {
  if (plan?.source === "file") return maintenanceText();
  if (!plan || plan.isDue) return Locale.text("restart.none");
  callOff();
  return "";
}

function readPlan() {
  return plan ? { remaining: Math.max(0, plan.at - Date.now()), reason: plan.reason, source: plan.source } : null;
}

async function runCommand(player, words) {
  if (!Core.has("permissions") || !(await Permissions.can(player, "restart"))) {
    player.sendChat(Locale.text("restart.staffOnly"));
    return;
  }
  const [first, ...rest] = words;
  const problem = first === "cancel" ? cancelRestart() : setRestart(Number(first), rest.join(" "));
  if (problem === rangeText()) player.sendChat(Locale.text("restart.usage", { max: LONGEST_DELAY_MIN }));
  else if (problem) player.sendChat(problem);
}

Events.on("rw-hud:restart:set", ({ minutes, reason, reply }) => reply(setRestart(minutes, reason)));
Events.on("rw-hud:restart:cancel", ({ reply }) => reply(cancelRestart()));
Events.on("rw-hud:restart:status", ({ reply }) => reply(readPlan()));

Events.on("chatCommand", (player, message, command) => {
  if (command.toLowerCase() !== "restart") return;
  const words = String(message ?? "").trim().split(/\s+/).slice(1);
  runCommand(player, words).catch((err) => console.error(`[${RESOURCE}] ${err.stack ?? err}`));
});

Events.on("rw:character:ready", ({ player }) => {
  if (plan) player.emit("rw-hud:restart", pack());
});

Core.when(RESOURCE, ["characters"], () => {
  setInterval(() => {
    syncFile();
    countDown();
  }, INTERVAL_MS);
});
