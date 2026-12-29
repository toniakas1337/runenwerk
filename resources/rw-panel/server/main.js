// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { Refusal, readInteger } = require("./validate.js");
const { key, travel, weather, limits } = require("./config.js");
const { Permissions, queryLimit, actionLimit, limitKey, isAllowed, findTarget } = require("./permissions.js");
const Log = require("./log.js");
const Players = require("./players.js");
const Character = require("./character.js");
const Life = require("./life.js");
const { WORLD, readCup, readServer } = require("./world.js");
const { PLACES, readOverview, readKind } = require("./places.js");
const { DESKS, readDesks, hasDesks } = require("./desks.js");
const { SETTINGS, OWNER, readModules, readSettings, readWords } = require("./settings.js");

const Characters = Core.service("characters");
const Admin = Core.service("admin");

const RESOURCE = "rw-panel";
const COMMANDS = new Set(["staff", "panel"]);
const NUMBER_MAX = Number.MAX_SAFE_INTEGER;
const CLOSES = new Set(["go-to", "noclip", "travel", "place-travel", "place-open", "desk-open"]);
const CHARACTER = new Map([...Character.CHARACTER, ...Life.LIFE]);
const ACTIONS = new Map([...CHARACTER, ...WORLD, ...PLACES, ...DESKS, ...SETTINGS]);
const NOT_FOUND = "admin:not-found";
const ERRORS = new Map([
  ["admin:forbidden", "error.forbidden"],
  [NOT_FOUND, "error.notFound"],
  ["admin:self", "error.self"],
  ["admin:other-world", "error.otherWorld"],
  ["admin:other-area", "error.otherArea"],
  ["admin:loading", "error.loading"],
  ["admin:travel-rejected", "error.travelRejected"],
  ["admin:travel-timeout", "error.travelTimeout"],
  ["admin:travel-failed", "error.travelFailed"],
  ["admin:disconnected", "error.disconnected"],
  ["admin:unavailable", "error.unavailable"],
  ["admin:ban-unverified", "error.banUnverified"],
  ["admin:environment-rejected", "error.environmentRejected"],
  ["money:insufficient", "error.insufficient"],
]);

const Locale = Core.locale(RESOURCE);
const known = new Set();

function send(player, name, data) {
  player.emit(name, JSON.stringify(data));
}

function explain(err) {
  if (err instanceof Refusal) return err.message;
  const textKey = ERRORS.get(err?.code);
  if (textKey) return Locale.text(textKey);
  console.error(`[${RESOURCE}] ${err?.stack ?? err}`);
  return Locale.text("error.failed");
}

function start(player, action, run) {
  run().catch((err) => {
    if (player.connected) send(player, "rw-panel:reply", { ok: false, action, text: explain(err) });
  });
}

function isEnabled({ service, part }) {
  return !service || Core.has(service, part);
}

async function signIn(player) {
  const isStaff = Boolean(Characters.active(player)) && (await Permissions.can(player, "view"));
  if (isStaff) {
    known.add(player.id);
    send(player, "rw-panel:state", { key, client: Locale.table("client.") });
  } else if (known.delete(player.id)) {
    send(player, "rw-panel:off", {});
  }
}

async function openPanel(player, isCommand) {
  const permissions = await Permissions.of(player);
  if (!permissions.includes("view") || !Characters.active(player)) {
    if (isCommand) player.sendChat(Locale.text(permissions.includes("view") ? "command.noCharacter" : "command.staffOnly"));
    return;
  }
  const roles = await Permissions.roles(player);
  send(player, "rw-panel:open", {
    locale: Locale.code,
    texts: Locale.table("page."),
    client: Locale.table("client."),
    permissions,
    roles: roles.map((role) => role.name).join(", "),
    serverName: Core.serverName(),
    me: player.id,
    noclip: Admin.isNoclip(player),
    travel: travel.map(({ group, name }) => ({ group, name })),
    weather: weather.map((preset) => preset.name),
    jobs: Players.readJobs(),
    hasDesks: await hasDesks(player),
    limits,
  });
}

async function readCharacter(player, data, permissions) {
  const number = readInteger(data.number, 0, NUMBER_MAX);
  const target = number === null ? null : Characters.byNumber(number);
  if (!target) return { what: "character", number, missing: true };
  try {
    const character = await Players.readCharacter(player, target, permissions);
    const [theirs, life] = await Promise.all([Permissions.of(target), Life.read(target, permissions)]);
    const can = [...CHARACTER].filter(([name, action]) => permissions.includes(action.permission) && isEnabled(action) && isAllowed(name, permissions, theirs, number === player.id));
    return { what: "character", character: { ...character, ...life, can: can.map(([name]) => name) } };
  } catch (err) {
    if (err?.code !== NOT_FOUND) throw err;
    return { what: "character", number, missing: true };
  }
}

const QUERIES = new Map([
  ["players", { permission: "view", read: (player) => Players.readList(player) }],
  ["character", { permission: "view", read: readCharacter }],
  ["cup", { permission: "view", service: "house", read: readCup }],
  ["server", { permission: "view", read: (player, data, permissions) => readServer(player, permissions) }],
  ["places", { permission: "view", read: readOverview }],
  ["place", { permission: "view", read: readKind }],
  ["desks", { permission: "view", read: readDesks }],
  ["settings", { permission: OWNER, read: readModules }],
  ["setting-words", { permission: OWNER, read: readWords }],
  ["setting-list", { permission: OWNER, read: readSettings }],
  ["items", { permission: "inventory", service: "inventory", part: "search", read: Life.readItems }],
  ["log", { permission: "audit", read: async (player) => ({ what: "log", lines: await Log.read(player) }) }],
]);

async function answer(player, data) {
  const query = QUERIES.get(String(data.what ?? ""));
  if (!query) return;
  const permissions = await Permissions.of(player);
  if (!permissions.includes(query.permission)) throw new Refusal(Locale.text("error.forbidden"));
  if (!isEnabled(query)) throw new Refusal(Locale.text("error.disabled"));
  send(player, "rw-panel:data", await query.read(player, data, permissions));
}

async function perform(player, data, name) {
  const action = ACTIONS.get(name);
  if (!action) throw new Refusal(Locale.text("error.unknownAction"));
  if (!(await Permissions.can(player, action.permission))) {
    console.warn(`[${RESOURCE}] Account ${player.accountId}: ${name} refused, the permission ${action.permission} is missing`);
    throw new Refusal(Locale.text("error.forbidden"));
  }
  if (!isEnabled(action)) throw new Refusal(Locale.text("error.disabled"));
  const target = CHARACTER.has(name) ? await findTarget(player, data.number, name) : null;
  const against = target ? ` against account ${target.accountId}` : "";
  const text = await action.run({ player, target, data });
  console.info(`[${RESOURCE}] Account ${player.accountId}: ${name}${against}. ${text}`);
  send(player, "rw-panel:reply", { ok: true, action: name, text, close: CLOSES.has(name) });
  await action.after?.({ player, data });
}

function readData(data) {
  return data && typeof data === "object" && !Array.isArray(data) ? data : {};
}

Events.onClient("rw-panel:open", (player) => {
  if (queryLimit.allow(limitKey(player))) start(player, "", () => openPanel(player, false));
});

Events.onClient("rw-panel:fetch", (player, data) => {
  if (queryLimit.allow(limitKey(player))) start(player, "", () => answer(player, readData(data)));
});

Events.onClient("rw-panel:act", (player, data) => {
  const request = readData(data);
  const name = typeof request.action === "string" ? request.action : "";
  if (!actionLimit.allow(limitKey(player))) {
    send(player, "rw-panel:reply", { ok: false, action: name, text: Locale.text("error.tooFast") });
    return;
  }
  start(player, name, () => perform(player, request, name));
});

Events.on("chatCommand", (player, message, command) => {
  if (!COMMANDS.has(command.toLowerCase()) || !queryLimit.allow(limitKey(player))) return;
  start(player, "", () => openPanel(player, true));
});

Events.on("rw:character:ready", ({ player }) => start(player, "", () => signIn(player)));

Events.on("rw:character:gone", ({ player }) => {
  if (known.delete(player.id)) send(player, "rw-panel:off", {});
});

Events.on("rw:groups:changed", ({ scope, id }) => {
  const affected = Characters.sessions().filter(({ account, character }) => (scope === "account" ? account.id : character?.id) === id);
  for (const { player } of affected) start(player, "", () => signIn(player));
});

Events.on("playerDisconnected", (player) => known.delete(player.id));

Core.when(RESOURCE, ["characters", "permissions"], () => {
  for (const { player } of Characters.sessions()) start(player, "", () => signIn(player));
});
Core.when(RESOURCE, ["db"], Log.setUp);

Events.on("resourceStart", (name) => {
  if (name && name !== RESOURCE) return;
  console.info(`[${RESOURCE}] Key for the staff panel: ${key}, ${travel.length} travel destinations, ${weather.length} weather presets`);
});
