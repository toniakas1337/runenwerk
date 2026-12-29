// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const Characters = Core.service("characters");
const House = Core.service("house");
const Money = Core.service("money");
const Needs = Core.service("needs", ["get"]);
const Combat = require("./combat");

const RESOURCE = "rw-hud";
const TIERS = [0, 1, 2];
const CM_PER_METER = 100;
const TIME_INTERVAL_MS = 30000;
const CASH_PAUSE_MS = 600;
const HOUSES = ["gryffindor", "hufflepuff", "ravenclaw", "slytherin"];

const Locale = Core.locale(RESOURCE);
const config = Core.config(RESOURCE, {
  key: "b",
  hide: ["autosave", "missionbanner", "xpmeter", "challenge", "companionlevel", "hinthud"],
  places: { HOG_: "hogwarts", Hogwarts: "hogwarts", HM_: "hogsmeade", Hogsmeade: "hogsmeade", Overland: "grounds" },
  ...Combat.DEFAULTS,
});
const key = typeof config.key === "string" && config.key ? config.key.toLowerCase() : "b";
const hide = Array.isArray(config.hide) ? config.hide.map((word) => String(word).toLowerCase()) : [];
const places = Object.entries(config.places ?? {});
const combat = Combat.readSettings(config);

const active = new Set();
const cashTimers = new Map();
const accounts = new Map();
const unnamedPlaces = new Set();

function start(run) {
  run().catch((err) => console.error(`[${RESOURCE}] ${err.stack ?? err}`));
}

function send(player, name, data) {
  player.emit(name, JSON.stringify(data));
}

function spaceOut(id) {
  return id.replace(/_/g, " ").replace(/([a-z])([A-Z])/g, "$1 $2");
}

function namePlace(name) {
  return Locale.table("places.")[name] ?? name;
}

function readPlace(player) {
  const location = player.location();
  const id = String(location?.regionId || location?.areaId || "");
  if (!id) return "";
  const hit = places.find(([prefix]) => id.startsWith(prefix));
  if (hit) return namePlace(String(hit[1]));
  if (!unnamedPlaces.has(id)) {
    unnamedPlaces.add(id);
    console.info(`[${RESOURCE}] Place without a display name: ${id}`);
  }
  return spaceOut(id);
}

function readTime() {
  return { hour: World.hour, minute: World.minute, scale: World.timeScale };
}

function readTiers() {
  return TIERS.map((tier) => Math.round((Voice.getTierRange(tier) || Voice.getRange()) / CM_PER_METER));
}

function nameHouse(house) {
  return { house: house ?? "", houseName: HOUSES.includes(house) ? Locale.text(`houses.${house}`) : "" };
}

async function readBalance(player) {
  try {
    const account = await Money.account(player);
    accounts.set(account.id, player);
    return account.balance;
  } catch (err) {
    console.warn(`[${RESOURCE}] Balance of player ${player.id} cannot be read: ${err.message ?? err}`);
    return null;
  }
}

function trimNeeds(needs) {
  if (!needs) return null;
  return { hunger: needs.hunger, thirst: needs.thirst, state: needs.state, hungry: needs.hungry, thirsty: needs.thirsty };
}

function readNeeds(player) {
  if (!Core.has("needs")) return null;
  try {
    return trimNeeds(Needs.get(player));
  } catch (err) {
    console.warn(`[${RESOURCE}] Hunger and thirst of player ${player.id} cannot be read: ${err.message ?? err}`);
    return null;
  }
}

async function show(player, character) {
  const house = await House.of(character.id);
  const cash = await Money.cash(player);
  const balance = await readBalance(player);
  if (!Characters.isActive(player, character.id)) return;

  player.setNametagVisible(false);
  active.add(player.id);
  send(player, "rw-hud:state", {
    name: character.name,
    ...nameHouse(house),
    cash,
    balance,
    needs: readNeeds(player),
    place: readPlace(player),
    time: readTime(),
    tier: Voice.getPlayerTier(player),
    tiers: readTiers(),
    key,
    hide,
    combat,
    potions: Combat.countPotions(player),
    locale: Locale.code,
    texts: Locale.table("page."),
    clientTexts: Locale.table("client."),
  });
}

function pass(player, part) {
  if (active.has(player.id)) send(player, "rw-hud:part", part);
}

function reportCash(player) {
  if (!active.has(player.id) || cashTimers.has(player.id)) return;
  const timer = setTimeout(() => {
    cashTimers.delete(player.id);
    start(async () => pass(player, { cash: await Money.cash(player), potions: Combat.countPotions(player) }));
  }, CASH_PAUSE_MS);
  cashTimers.set(player.id, timer);
}

function reportBalance({ transaction }) {
  for (const id of [transaction.fromAccount, transaction.toAccount]) {
    const player = accounts.get(id);
    if (player && active.has(player.id)) start(async () => pass(player, { balance: await readBalance(player) }));
  }
}

function cleanUp(player) {
  for (const [id, owner] of accounts) if (owner.id === player.id) accounts.delete(id);
  active.delete(player.id);
  clearTimeout(cashTimers.get(player.id));
  cashTimers.delete(player.id);
}

function setUp() {
  for (const { player, character } of Characters.sessions()) if (character) start(() => show(player, character));
}

Events.on("rw:character:ready", ({ player, character }) => start(() => show(player, character)));
Events.on("rw:character:gone", ({ player }) => {
  if (active.has(player.id)) send(player, "rw-hud:off", {});
  cleanUp(player);
});
Events.on("rw:session:gone", ({ player }) => cleanUp(player));
Events.on("playerDisconnected", cleanUp);

Events.on("rw:house:changed", ({ player, house }) => {
  if (player) pass(player, nameHouse(house));
});
Events.on("rw:needs:changed", (needs) => {
  if (needs?.player) pass(needs.player, { needs: trimNeeds(needs) });
});
Events.on("playerInventoryUpdated", reportCash);
Events.on("rw:money:account", reportBalance);
Events.on("rw:session:ready", ({ player }) => player.setNametagVisible(false));
Events.on("playerLocationChanged", (player) => pass(player, { place: readPlace(player) }));
Events.on("playerVoiceTierChange", (player, tier) => pass(player, { tier }));

setInterval(() => {
  if (active.size) Events.emitAllClients("rw-hud:time", JSON.stringify(readTime()));
}, TIME_INTERVAL_MS);

Events.on("resourceStart", (name) => {
  if (name !== RESOURCE) return;
  const ranges = readTiers().map((meters) => `${meters} m`).join(", ");
  console.info(`[${RESOURCE}] Key for the voice range: ${key}, ranges: ${ranges}`);
});

Core.when(RESOURCE, ["characters", "house", "money"], setUp);
