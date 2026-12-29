// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const Characters = Core.service("characters");
const Meta = Core.service("meta");
const Db = Core.service("db");
const Notify = Core.service("notify");
const Money = Core.service("money");
const House = Core.service("house");
const SpellsService = Core.service("spells");
const WorldService = Core.service("world");
const Permissions = Core.service("permissions");
const Display = Core.service("display", ["offer"]);
const Counter = require("./counter.js");
const Setup = require("./setup.js");

const RESOURCE = "rw-arrival";
const STATE = "rw-arrival:state";
const CHOICE = "rw-arrival:choice";
const LOCK = "no-wand";
const NEAR_CM = 4000;
const PAUSE_MS = 1500;
const WAY_TO_HAT_MS = 3500;
const FACING_MS = 2000;
const PLACE_KEYS = ["platform", "ollivander", "hat"];
const HOUSES = ["gryffindor", "hufflepuff", "ravenclaw", "slytherin"];

const Locale = Core.locale(RESOURCE);
const config = Core.config(RESOURCE, { startMoney: 50, wandPrice: 7, lead: 10, ollivanderCharacter: true });
const hasCharacter = config.ollivanderCharacter !== false;
const startMoney = whole(config.startMoney, 50);
const wandPrice = whole(config.wandPrice, 7);
const lead = whole(config.lead, 10);

const places = new Map();
const ceremonies = new Map();
const sent = new Set();
const busy = new Set();
const underway = new Set();
const waiting = new Map();
const inputs = Core.limiter({ amount: 5, windowMs: 2000 });
let unregisterPlatform = null;
let unregisterShop = null;

function whole(value, fallback) {
  return Number.isInteger(value) && value > 0 ? value : fallback;
}

function start(run) {
  run().catch((err) => console.error(`[${RESOURCE}] ${err.stack ?? err}`));
}

function announce(name, data) {
  start(async () => Events.emit(name, data));
}

function wait(ms) {
  return new Promise((done) => setTimeout(done, ms));
}

function send(player, name, data) {
  player.emit(name, JSON.stringify(data));
}

function isStillThere(player, character) {
  return Characters.isActive(player, character.id);
}

function markerOf(player) {
  return `ollivander:${player.id}`;
}

function placeName(key) {
  return Locale.text(`places.${key}`);
}

function houseName(house) {
  return Locale.text(`houses.${house}`);
}

async function loadPlaces() {
  await Db.query(
    `CREATE TABLE IF NOT EXISTS rw_arrival_places (
       place VARCHAR(24) NOT NULL PRIMARY KEY,
       area_id VARCHAR(64) NOT NULL,
       x DOUBLE NOT NULL,
       y DOUBLE NOT NULL,
       z DOUBLE NOT NULL,
       yaw DOUBLE NOT NULL DEFAULT 0
     )`,
  );
  const rows = await Db.query("SELECT place, area_id, x, y, z, yaw FROM rw_arrival_places");
  places.clear();
  for (const row of rows) {
    if (!PLACE_KEYS.includes(row.place)) continue;
    places.set(row.place, {
      x: Number(row.x),
      y: Number(row.y),
      z: Number(row.z),
      area: row.area_id,
      yaw: Number(row.yaw),
    });
  }
}

async function savePlace(key, place) {
  await Db.query(
    `INSERT INTO rw_arrival_places (place, area_id, x, y, z, yaw) VALUES (?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE area_id = VALUES(area_id), x = VALUES(x), y = VALUES(y), z = VALUES(z), yaw = VALUES(yaw)`,
    [key, place.area, place.x, place.y, place.z, place.yaw],
  );
  places.set(key, place);
}

async function deletePlace(key) {
  await Db.query("DELETE FROM rw_arrival_places WHERE place = ?", [key]);
  places.delete(key);
}

function setUp() {
  unregisterPlatform?.();
  unregisterShop?.();
  unregisterPlatform = null;
  unregisterShop = null;

  const platform = places.get("platform");
  if (platform) {
    unregisterPlatform = WorldService.registerSpawn({
      id: "platform",
      module: RESOURCE,
      name: Locale.text("platform.name"),
      text: Locale.text("platform.text"),
      place: platform,
    });
  }

  const shop = places.get("ollivander");
  if (shop) {
    unregisterShop = WorldService.registerSpot({
      id: "ollivander",
      module: RESOURCE,
      name: Locale.text("shop.name"),
      text: Locale.text("shop.text"),
      place: shop,
      radius: 300,
      character: hasCharacter ? { model: "GerboldOllivander", name: Locale.text("shop.keeper") } : undefined,
      run: buy,
    });
  }
}

async function read(player, character) {
  const state = (await Meta.get(character.id, STATE)) ?? {};
  if (state.step) return state;
  const current = await House.of(character.id);
  return { ...state, step: current ? "done" : "wand" };
}

function remember(character, state) {
  return Meta.set(character.id, STATE, state);
}

async function countMembers() {
  const counts = new Map(HOUSES.map((house) => [house, 0]));
  for (const { house, members } of await House.count()) {
    if (counts.has(house)) counts.set(house, members);
  }
  return counts;
}

function assign(wish, alternative, counts) {
  const smallest = Math.min(...counts.values());
  const isTooFull = counts.get(wish) - smallest >= lead;
  return isTooFull && counts.get(alternative) < counts.get(wish) ? alternative : wish;
}

function isNear(player, place) {
  const here = player.position;
  if (!here || player.location()?.areaId !== place.area) return false;
  return Math.hypot(here.x - place.x, here.y - place.y, here.z - place.z) <= NEAR_CM;
}

async function giveStartMoney(player, character, state) {
  try {
    await Money.give(player, startMoney);
  } catch (err) {
    console.error(`[${RESOURCE}] Start money for character ${character.id} follows at the next arrival: ${err.message ?? err}`);
    return state;
  }
  const next = { ...state, startMoney: true };
  await remember(character, next);
  return next;
}

async function prepare(player, character) {
  let state = await read(player, character);
  if (state.step === "done" || !isStillThere(player, character)) return null;

  if (!state.startMoney) state = await giveStartMoney(player, character, state);
  if (state.step === "wand" && !places.has("ollivander")) {
    state = { ...state, step: "hat" };
    await remember(character, state);
  }
  return isStillThere(player, character) ? state : null;
}

async function guide(player, character) {
  if (underway.has(player.id)) return;

  let state = null;
  underway.add(player.id);
  try {
    state = await prepare(player, character);
  } finally {
    underway.delete(player.id);
  }
  if (!state) return;

  if (state.step === "wand") await showRoute(player, character, state);
  else await callToHat(player, character);
}

function release(player) {
  SpellsService.unlock(player, RESOURCE, LOCK);
  WorldService.removeMarker(markerOf(player), RESOURCE);
}

async function showRoute(player, character, state) {
  const shop = places.get("ollivander");
  SpellsService.lock(player, { module: RESOURCE, id: LOCK, reason: Locale.text("wand.lock") });
  const marker = await setMarker(player, shop);
  if (!isStillThere(player, character)) {
    release(player);
    return;
  }
  send(player, "rw-arrival:route", { marker, text: Locale.text("shop.route") });

  if (state.welcomed) {
    Notify.info(player, { title: Locale.text("wand.reminder.title"), text: Locale.text("wand.reminder.text") });
    return;
  }
  await remember(character, { ...state, welcomed: true });
  await Notify.ask(player, {
    title: Locale.text("wand.welcome.title"),
    text: Locale.text("wand.welcome.text", { amount: startMoney }),
    yes: Locale.text("wand.welcome.yes"),
  });
}

function setMarker(player, shop) {
  return WorldService.setMarker({
    id: markerOf(player),
    module: RESOURCE,
    name: Locale.text("shop.marker"),
    place: shop,
    audience: [player],
    showOnHud: true,
  });
}

function buyByCommand(player) {
  const shop = places.get("ollivander");
  if (!shop || !isNear(player, shop)) {
    player.sendChat(Locale.text("wand.notHere"));
    return;
  }
  start(() => buy(player));
}

async function askForWand(player) {
  const answer = await Counter.ask(player, { price: wandPrice, cash: await Money.cash(player) });
  if (answer !== Counter.NOT_SHOWN) return answer;
  return Notify.ask(player, {
    title: Locale.text("wand.offer.title"),
    text: Locale.text("wand.offer.text", { price: wandPrice }),
    yes: Locale.text("wand.offer.yes"),
    no: Locale.text("wand.offer.no"),
  });
}

async function buy(player) {
  const character = Characters.active(player);
  if (!character || busy.has(player.id)) return;

  busy.add(player.id);
  try {
    if ((await read(player, character)).step !== "wand") {
      Notify.info(player, { title: Locale.text("wand.owned.title"), text: Locale.text("wand.owned.text") });
      return;
    }
    if ((await askForWand(player)) !== true || !isStillThere(player, character)) return;

    const state = await read(player, character);
    if (state.step !== "wand") return;

    const cash = await Money.cash(player);
    const paid = Math.min(cash, wandPrice);
    if (!isStillThere(player, character)) return;
    if (paid > 0) await Money.take(player, paid);
    await remember(character, { ...state, step: "hat" });
    release(player);
    Counter.celebrate(player);

    Notify.info(player, {
      title: Locale.text("wand.bought.title"),
      text: paid < wandPrice ? Locale.text("wand.bought.short", { paid }) : Locale.text("wand.bought.full"),
      kind: "success",
    });
    console.info(`[${RESOURCE}] Character ${character.id}: wand for ${paid} galleons`);
    announce("rw:arrival:wand", { characterId: character.id });
    setTimeout(() => start(() => callToHat(player, character)), WAY_TO_HAT_MS);
  } finally {
    busy.delete(player.id);
    Counter.shut(player);
  }
}

async function callToHat(player, character) {
  if (!isStillThere(player, character)) return;

  const hall = places.get("hat");
  if (hall && !sent.has(player.id) && !isNear(player, hall)) {
    sent.add(player.id);
    await wait(PAUSE_MS);
    if (!isStillThere(player, character)) return;
    try {
      await WorldService.send(player, { id: "rw-hat", name: Locale.text("hat.destination"), place: hall });
      return;
    } catch (err) {
      console.error(`[${RESOURCE}] Way to the hat failed for character ${character.id}: ${err.message ?? err}`);
      if (!isStillThere(player, character)) return;
    }
  }

  ceremonies.set(player.id, character.id);
  send(player, "rw-arrival:hat", {
    name: character.name,
    houses: HOUSES.map((key) => ({ key, label: houseName(key) })),
    locale: Locale.code,
    texts: Locale.table("page."),
    clientTexts: Locale.table("client."),
  });
}

async function choose(player, data) {
  const character = Characters.active(player);
  if (busy.has(player.id)) return;
  if (!character || ceremonies.get(player.id) !== character.id) {
    send(player, "rw-arrival:error", { message: Locale.text("page.error.interrupted") });
    return;
  }

  const wish = String(data?.wish ?? "");
  const alternative = String(data?.alternative ?? "");
  if (!HOUSES.includes(wish) || !HOUSES.includes(alternative) || wish === alternative) {
    send(player, "rw-arrival:error", { message: Locale.text("page.error.same") });
    return;
  }

  busy.add(player.id);
  try {
    const current = await House.of(character.id);
    const house = current ?? assign(wish, alternative, await countMembers());
    const isWish = Boolean(current) || house === wish;
    if (!isStillThere(player, character)) return;
    if (!current) {
      await Meta.set(character.id, CHOICE, { wish, alternative });
      await House.set(player, house, { module: RESOURCE, reason: Locale.text(isWish ? "hat.reason.wish" : "hat.reason.alternative") });
      announce("rw:arrival:sorted", { characterId: character.id, house, wish, isWish });
    }
    await remember(character, { ...(await read(player, character)), step: "done" });
    ceremonies.delete(player.id);
    sent.delete(player.id);
    send(player, "rw-arrival:house", { house, wish, isWish });
    console.info(`[${RESOURCE}] Character ${character.id}: ${house} (wish ${wish}, alternative ${alternative})`);
  } catch (err) {
    send(player, "rw-arrival:error", { message: Locale.text("page.error.unsure") });
    throw err;
  } finally {
    busy.delete(player.id);
  }
}

function isAdmin(player) {
  return Core.has("permissions") && Permissions.can(player, "world");
}

function report(player, run) {
  run().catch((err) => {
    console.error(`[${RESOURCE}] ${err.stack ?? err}`);
    player.sendChat(Locale.text("staff.failed"));
  });
}

async function putPlace(player, key, yaw) {
  const here = player.position;
  const area = player.location()?.areaId;
  if (!here || !area) return { error: Locale.text("staff.noArea") };
  await savePlace(key, { x: here.x, y: here.y, z: here.z, area, yaw: Number.isFinite(yaw) ? yaw : 0 });
  setUp();
  console.info(`[${RESOURCE}] Place ${key} set by account ${player.accountId}`);
  return { text: Locale.text("staff.saved", { name: placeName(key) }) };
}

async function clearPlace(key) {
  await deletePlace(key);
  setUp();
  return { text: Locale.text("staff.removed", { name: placeName(key) }) };
}

async function setPlace(player, yaw) {
  const key = waiting.get(player.id);
  if (!key) return;
  waiting.delete(player.id);
  if (!(await isAdmin(player))) return;

  const { text, error } = await putPlace(player, key, yaw);
  player.sendChat(text ?? error);
}

async function reset(player) {
  const character = Characters.active(player);
  if (!character) {
    player.sendChat(Locale.text("noCharacter"));
    return;
  }
  const state = (await Meta.get(character.id, STATE)) ?? {};
  if (await House.of(character.id)) await House.clear(player, { module: RESOURCE, reason: Locale.text("staff.resetReason") });
  await remember(character, { startMoney: Boolean(state.startMoney) });
  ceremonies.delete(player.id);
  sent.delete(player.id);
  release(player);
  player.sendChat(Locale.text("staff.reset"));
  await guide(player, character);
}

async function runCommand(player, words) {
  if (!(await isAdmin(player))) {
    player.sendChat(Locale.text("staff.only"));
    return;
  }
  const [word, extra] = words;
  if (!word) {
    for (const key of PLACE_KEYS) {
      const place = places.get(key);
      player.sendChat(
        place ? Locale.text("staff.placeSet", { name: placeName(key), area: place.area }) : Locale.text("staff.placeMissing", { name: placeName(key) }),
      );
    }
    player.sendChat(Locale.text("staff.usage"));
    player.sendChat(Locale.text("staff.usageReset"));
    return;
  }
  if (PLACE_KEYS.includes(word) && extra === "remove") {
    player.sendChat((await clearPlace(word)).text);
    return;
  }
  if (word === "reset") {
    await reset(player);
    return;
  }
  if (!PLACE_KEYS.includes(word)) {
    player.sendChat(Locale.text("staff.unknown"));
    return;
  }
  waiting.set(player.id, word);
  send(player, "rw-arrival:facing", {});
  setTimeout(() => report(player, () => setPlace(player, 0)), FACING_MS);
}

function readWords(message, name) {
  const words = String(message ?? "").trim().toLowerCase().split(/\s+/).filter(Boolean);
  return words[0]?.replace(/^\//, "") === name ? words.slice(1) : words;
}

function cleanUp(player) {
  ceremonies.delete(player.id);
  sent.delete(player.id);
  busy.delete(player.id);
  underway.delete(player.id);
  waiting.delete(player.id);
  Counter.shut(player);
  release(player);
}

Events.on("rw:character:ready", ({ player, character }) => start(() => guide(player, character)));
Events.on("rw:character:gone", ({ player }) => cleanUp(player));
Events.on("rw:session:gone", ({ player }) => cleanUp(player));

Events.onClient("rw-arrival:choice", (player, data) => {
  if (inputs.allow(player.id)) start(() => choose(player, data));
});
Events.onClient("rw-arrival:facing", (player, data) => {
  if (inputs.allow(player.id)) report(player, () => setPlace(player, Number(data?.yaw)));
});

Events.onClient("rw-arrival:wand", (player, data) => {
  if (inputs.allow(player.id)) Counter.note(player, data);
});

Events.onClient("rw-arrival:route", (player) => {
  if (inputs.allow(player.id)) console.warn(`[${RESOURCE}] The marker to Ollivander does not reach player ${player.id}`);
});

Events.on("playerDisconnect", cleanUp);
Events.on("playerDisconnected", cleanUp);

Events.on("chatCommand", (player, message, command) => {
  const name = command.toLowerCase();
  if (name === "arrival") {
    report(player, () => runCommand(player, readWords(message, name)));
    return;
  }
  if (name === "wand") {
    buyByCommand(player);
    return;
  }
  if (name !== "sorting") return;

  const character = Characters.active(player);
  if (!character) {
    player.sendChat(Locale.text("noCharacter"));
    return;
  }
  start(async () => {
    const current = await House.of(character.id);
    if (current) player.sendChat(Locale.text("hat.current", { house: houseName(current) }));
    else await guide(player, character);
  });
});

Core.when(RESOURCE, ["display"], () => Display.offer({ module: RESOURCE, name: Locale.text("shop.text"), goods: () => [{ id: "wand", name: Locale.text("wand.scene.name") }] }));

Core.when(RESOURCE, ["db", "world"], async () => {
  await loadPlaces();
  setUp();
  Setup.register({ places, keys: PLACE_KEYS, nameOf: placeName, may: isAdmin, set: putPlace, remove: clearPlace });
  const missing = PLACE_KEYS.filter((key) => !places.has(key));
  console.info(
    `[${RESOURCE}] Start money ${startMoney}, wand ${wandPrice}, alternative house from a lead of ${lead} characters, ` +
      (missing.length ? `still without a place: ${missing.join(", ")}` : "all places set"),
  );
});
