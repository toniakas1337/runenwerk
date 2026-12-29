// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const http = require("node:http");

const Core = Imports.get("rw-core").core;
const Characters = Core.service("characters");

const RESOURCE = "rw-handbook";
const ACCOUNT_ID = /^[0-9a-f]{32}$/;
const CM_PER_METER = 100;
const BRIDGE_MS = 5000;
const REPORT_MIN = 12;
const REPORT_MAX = 400;
const NEARBY_LIMIT = 10;
const CHAPTER_MAX = 40;
const OPEN = new Set(["help", "handbook"]);
const UNSTUCK = "unstuck";
const REPORT = "report";
const WINDOWS = [
  { id: "handbook", order: 310, chapter: "" },
  { id: "rules", order: 320, chapter: "rules" },
  { id: "report", order: 330, chapter: "get-help" },
];

const socket = process.env.RW_DISCORD_SOCKET || "/bruecke/bruecke.sock";
const secret = process.env.RW_DISCORD_KEY || "";

const Locale = Core.locale(RESOURCE);
const config = Core.config(RESOURCE, {
  key: "f5",
  keys: [
    ["escape", "pauseMenu"],
    ["f2", "mainMenu"],
    ["x", "radialMenu"],
    ["f5", "handbook"],
    ["f6", "emoteMenu"],
    ["f8", "schoolbook"],
    ["k", "emoteWheel"],
    ["c", "gait"],
    ["f", "interact"],
    ["v", "talk"],
    ["b", "voiceRange"],
    ["altWheel", "voiceRangeWheel"],
    ["j", "duelAccept"],
    ["n", "duelDecline"],
    ["h", "revive"],
    ["m", "map"],
    ["i", "inventory"],
    ["f9", "microphone"],
  ],
  report: { cooldownS: 120, radiusM: 30 },
  unstuck: {
    waitS: 20,
    cooldownMin: 15,
    toleranceM: 3,
    destinations: { HOG_: "FT_HW_GreatHall", Hogwarts: "FT_HW_GreatHall" },
    fallback: "FT_CentralHogsmeade",
  },
  rulebook: "",
});

function positive(value, fallback) {
  return Number.isFinite(Number(value)) && Number(value) > 0 ? Number(value) : fallback;
}

function lookUp(table, id) {
  return Object.hasOwn(table, id) ? table[id] : id;
}

const keyNames = Locale.table("keyNames.");
const keyTexts = Locale.table("keys.");
const key = typeof config.key === "string" && config.key ? config.key.toLowerCase() : "f5";
const keys = (Array.isArray(config.keys) ? config.keys : [])
  .filter((row) => Array.isArray(row) && row.length === 2)
  .map(([name, purpose]) => [lookUp(keyNames, String(name)), lookUp(keyTexts, String(purpose))]);
const reportCooldown = positive(config.report?.cooldownS, 120) * 1000;
const radius = positive(config.report?.radiusM, 30) * CM_PER_METER;
const waitS = positive(config.unstuck?.waitS, 20);
const unstuckCooldown = positive(config.unstuck?.cooldownMin, 15) * 60000;
const tolerance = positive(config.unstuck?.toleranceM, 3) * CM_PER_METER;
const destinations = Object.entries(config.unstuck?.destinations ?? {});
const fallback = String(config.unstuck?.fallback || "FT_CentralHogsmeade");
const rulebook = String(config.rulebook ?? "").trim();

Core.provide(RESOURCE, "keys", { list: () => keys.map((row) => [...row]) });

const lastReport = new Map();
const lastUnstuck = new Map();
const waiting = new Map();

function start(run) {
  run().catch((err) => console.error(`[${RESOURCE}] ${err.stack ?? err}`));
}

function distance(a, b) {
  return a && b ? Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) : Infinity;
}

function readRegion(player) {
  const location = player.location();
  return String(location?.regionId || location?.areaId || "");
}

function post(path, data) {
  const body = JSON.stringify(data);
  const options = {
    socketPath: socket,
    path,
    method: "POST",
    timeout: BRIDGE_MS,
    headers: {
      "content-type": "application/json",
      "content-length": Buffer.byteLength(body),
      authorization: `Bearer ${secret}`,
    },
  };

  return new Promise((resolve, reject) => {
    const request = http.request(options, (response) => {
      response.resume();
      response.on("end", () => {
        if (response.statusCode === 200) resolve();
        else reject(new Error(`The bridge answers with ${response.statusCode}`));
      });
    });
    const deadline = setTimeout(() => request.destroy(new Error("The bridge does not answer in time")), BRIDGE_MS);
    request.on("timeout", () => request.destroy(new Error("The bridge does not answer in time")));
    request.on("error", reject);
    request.on("close", () => clearTimeout(deadline));
    request.end(body);
  });
}

function readNearby(player) {
  const here = player.position;
  const area = player.location()?.areaId;
  return Characters.sessions()
    .map((session) => session.player)
    .filter((other) => other.id !== player.id && other.location()?.areaId === area)
    .filter((other) => distance(other.position, here) <= radius)
    .map((other) => Characters.active(other)?.name)
    .filter(Boolean)
    .slice(0, NEARBY_LIMIT);
}

async function report(player, text) {
  const account = String(player.accountId ?? "").toLowerCase();
  if (!ACCOUNT_ID.test(account) || !secret) {
    player.sendChat(Locale.text("report.unavailable"));
    return;
  }
  if (text.length < REPORT_MIN) {
    player.sendChat(Locale.text("report.usage"));
    return;
  }
  const remaining = reportCooldown - (Date.now() - (lastReport.get(account) ?? 0));
  if (remaining > 0) {
    player.sendChat(Locale.plural("report.cooldown", Math.ceil(remaining / 1000)));
    return;
  }

  lastReport.set(account, Date.now());
  const message = {
    accountId: account,
    figur: Characters.active(player)?.name ?? "",
    ort: readRegion(player),
    text: text.slice(0, REPORT_MAX),
    nahe: readNearby(player),
  };
  try {
    await post("/meldung", message);
    player.sendChat(Locale.text("report.sent"));
    console.info(`[${RESOURCE}] Report of account ${account} passed on`);
  } catch (err) {
    lastReport.delete(account);
    console.error(`[${RESOURCE}] Report of account ${account} did not get through: ${err.message ?? err}`);
    player.sendChat(Locale.text("report.failed"));
  }
}

function readDestination(player) {
  const region = readRegion(player);
  const hit = destinations.find(([prefix]) => region.startsWith(prefix));
  return hit ? String(hit[1]) : fallback;
}

function rescue(player, character, origin) {
  waiting.delete(player.id);
  if (!player.connected || !Characters.isActive(player, character.id)) return;
  if (distance(player.position, origin) > tolerance) {
    player.sendChat(Locale.text("unstuck.moved"));
    return;
  }
  const region = readRegion(player);
  const destination = readDestination(player);
  if (player.fastTravel(destination) === 0) {
    console.error(`[${RESOURCE}] The game does not know the destination ${destination}`);
    player.sendChat(Locale.text("unstuck.failed"));
    return;
  }
  lastUnstuck.set(character.id, Date.now());
  console.info(`[${RESOURCE}] Character ${character.id} was stuck (${region}) and went to ${destination}`);
}

function unstick(player) {
  const character = Characters.active(player);
  if (!character) {
    player.sendChat(Locale.text("unstuck.noCharacter"));
    return;
  }
  if (waiting.has(player.id)) {
    player.sendChat(Locale.text("unstuck.waiting"));
    return;
  }
  const remaining = unstuckCooldown - (Date.now() - (lastUnstuck.get(character.id) ?? 0));
  if (remaining > 0) {
    player.sendChat(Locale.plural("unstuck.cooldown", Math.ceil(remaining / 60000)));
    return;
  }
  const origin = player.position;
  player.sendChat(Locale.plural("unstuck.wait", waitS));
  waiting.set(player.id, setTimeout(() => rescue(player, character, origin), waitS * 1000));
}

function forget(player) {
  clearTimeout(waiting.get(player.id));
  waiting.delete(player.id);
}

function open(player, chapter) {
  player.emit("rw-handbook:open", JSON.stringify({ chapter }));
}

for (const { id, order, chapter } of WINDOWS) {
  Core.registerWindow(RESOURCE, {
    id,
    order,
    name: Locale.text(`windows.${id}.name`),
    about: Locale.text(`windows.${id}.about`),
    open: (player) => open(player, chapter),
  });
}

Events.on("chatCommand", (player, message, command) => {
  const name = command.toLowerCase();
  if (OPEN.has(name)) {
    open(player, String(message ?? "").trim().replace(/^\S+\s*/, "").slice(0, CHAPTER_MAX));
    return;
  }
  if (name === UNSTUCK) {
    unstick(player);
    return;
  }
  if (name !== REPORT) return;
  const text = String(message ?? "").trim().replace(/^\S+\s*/, "").replace(/\s+/g, " ");
  start(() => report(player, text));
});

function sendState(player) {
  player.emit("rw-handbook:state", JSON.stringify({
    key,
    keys,
    serverName: Core.serverName(),
    rulebook,
    locale: Locale.code,
    texts: Locale.table("page."),
    client: Locale.table("client."),
  }));
}

Events.on("rw:character:ready", ({ player }) => sendState(player));
Core.when(RESOURCE, ["characters"], () => {
  for (const { player, character } of Characters.sessions()) if (character) sendState(player);
});
Events.on("rw:character:gone", ({ player }) => {
  forget(player);
  player.emit("rw-handbook:off", "{}");
});
Events.on("playerDisconnected", forget);

Events.on("resourceStart", (name) => {
  if (name !== RESOURCE) return;
  if (!secret) console.warn(`[${RESOURCE}] RW_DISCORD_KEY is missing, /report does not reach the staff.`);
  console.info(`[${RESOURCE}] Key for the handbook: ${key}`);
});
