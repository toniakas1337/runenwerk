// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const Permissions = require("./permissions");

const Characters = Core.service("characters");
const Groups = Core.service("groups");
const Discord = Core.service("discord");

const RESOURCE = "rw-staff";
const INTERVAL_MS = 5 * 60000;
const FAST_TRAVEL_ID = /^FT_[A-Za-z0-9_]{2,60}$/i;
const DESTINATIONS = new Map([
  ["hogsmeade", "FT_CentralHogsmeade"],
  ["north", "FT_Hogsmeade_North"],
  ["south", "FT_Hogsmeade_South"],
  ["west", "FT_Hogsmeade_West"],
  ["hall", "FT_HW_GreatHall"],
  ["library", "FT_HW_Library"],
  ["hospitalwing", "FT_HW_HospitalWing"],
  ["dungeon", "FT_HW_HogwartsDungeon"],
  ["astronomy", "FT_HW_AstronomyTower"],
  ["greenhouse", "FT_HW_Greenhouses"],
  ["boathouse", "FT_HW_Boathouse"],
  ["viaduct", "FT_HW_ViaductCourtyard"],
  ["gryffindor", "FT_HW_GryffindorCommonRoom"],
  ["hufflepuff", "FT_HW_HufflepuffCommonRoom"],
  ["ravenclaw", "FT_HW_RavenclawCommonRoom"],
  ["slytherin", "FT_HW_SlytherinCommonRoom"],
]);

const Locale = Core.locale(RESOURCE);

async function reconcile(account, fresh) {
  if (!account.launcherId || !account.isVerified) return;

  const wanted = Permissions.groupsFrom(await Discord.get(account.launcherId, fresh));
  const current = await Groups.ofAccount(account.id);

  for (const [group, grade] of wanted) {
    if (current.some((row) => row.group === group && row.grade === grade && row.module === RESOURCE)) continue;
    await Groups.setAccount(account.id, group, grade, RESOURCE);
    console.info(`[${RESOURCE}] Account ${account.id}: ${group} grade ${grade}`);
  }
  for (const row of current) {
    if (row.module !== RESOURCE || wanted.has(row.group)) continue;
    await Groups.removeAccount(account.id, row.group);
    console.info(`[${RESOURCE}] Account ${account.id}: ${row.group} removed`);
  }
}

function startReconcile({ account }, fresh) {
  reconcile(account, fresh).catch((err) => console.error(`[${RESOURCE}] Roles for account ${account.id} not reconciled: ${err.message ?? err}`));
}

function reconcileAll() {
  if (!Core.has("characters")) return;
  Characters.sessions().forEach((session) => startReconcile(session, true));
}

function setUp() {
  console.info(`[${RESOURCE}] Staff roles come from Discord, reconciled every ${INTERVAL_MS / 60000} minutes`);
  reconcileAll();
  setInterval(reconcileAll, INTERVAL_MS);
}

Core.provide(RESOURCE, "permissions", {
  roles: Permissions.roles,
  of: Permissions.of,
  can: Permissions.can,
  all: Permissions.all,
});

Events.on("rw:session:ready", (session) => startReconcile(session, false));

Core.when(RESOURCE, ["characters", "groups", "discord"], setUp);

async function travel(player, word) {
  if (!(await Permissions.can(player, "travel"))) {
    player.sendChat(Locale.text("forbidden"));
    return;
  }
  if (!word) {
    player.sendChat(Locale.text("travel.destinations", { destinations: [...DESTINATIONS.keys()].join(", ") }));
    player.sendChat(Locale.text("travel.hint"));
    return;
  }
  const destination = DESTINATIONS.get(word.toLowerCase()) ?? (FAST_TRAVEL_ID.test(word) ? word : null);
  if (!destination || player.fastTravel(destination) === 0) player.sendChat(Locale.text("travel.unknown"));
}

async function role(player) {
  const own = await Permissions.roles(player);
  player.sendChat(own.length ? Locale.text("role.list", { roles: own.map((entry) => entry.name).join(", ") }) : Locale.text("role.none"));
}

function readWords(message, command) {
  const words = String(message ?? "").trim().split(/\s+/).filter(Boolean);
  return words[0]?.replace(/^\//, "").toLowerCase() === command ? words.slice(1) : words;
}

Events.on("chatCommand", (player, message, command) => {
  const name = command.toLowerCase();
  if (name === "travel" || name === "role") {
    const run = name === "travel" ? travel(player, readWords(message, name)[0]) : role(player);
    run.catch((err) => console.error(`[${RESOURCE}] ${err.stack ?? err}`));
    return;
  }
  if (name !== "account") return;
  player.sendChat(player.accountId ? Locale.text("account.id", { id: player.accountId }) : Locale.text("account.none"));
});
