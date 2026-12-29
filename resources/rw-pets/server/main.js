// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { RESOURCE, TREAT, care, company } = require("./config.js");
const { Locale, Refusal, report, safe, refuse, send, inform } = require("./base.js");
const Care = require("./care.js");
const Company = require("./company.js");
const Errands = require("./errands.js");
const Gifts = require("./gifts.js");
const Home = require("./home.js");
const Kinds = require("./kinds.js");
const Pets = require("./pets.js");
const Setup = require("./setup.js");
const Shops = require("./shops.js");
const Staff = require("./staff.js");
const Tables = require("./tables.js");
const Trade = require("./trade.js");
const Windows = require("./windows.js");

const Characters = Core.service("characters");
const Display = Core.service("display", ["offer"]);

const SERVICES = ["characters", "db", "notify", "inventory", "money", "world"];
const DATA_MAX = 2000;

const orders = Core.limiter({ amount: 16, windowMs: 4000 });
const openings = Core.limiter({ amount: 6, windowMs: 6000 });
const flights = Core.limiter({ amount: 10, windowMs: 10000 });
const busy = new Set();
let isReady = false;

function limitKey(player) {
  return String(player.accountId || player.id);
}

function explain(err) {
  if (err instanceof Refusal) return err.message;
  report(err);
  return Locale.text("failed");
}

function readData(raw) {
  if (typeof raw === "string" && raw.length > DATA_MAX) return null;
  try {
    const data = typeof raw === "string" ? JSON.parse(raw) : raw;
    return data && typeof data === "object" ? data : null;
  } catch {
    return null;
  }
}

function readOrder(raw) {
  const order = readData(raw);
  return typeof order?.action === "string" ? order : null;
}

async function removeShop(player, character, { id }) {
  await Staff.demand(player, "shops");
  const text = await Shops.remove(player, { id });
  Windows.closeShop(id);
  return text;
}

function search(player, character, order) {
  Windows.update(player, { search: Staff.readSearch(order) });
}

const ACTIONS = {
  home: {
    look: () => undefined,
    call: Home.call,
    dismiss: Home.dismiss,
    place: Home.setPlace,
    wait: Home.wait,
    feed: Home.feed,
    rename: Home.rename,
    introduce: Home.introduce,
    give: Gifts.offer,
  },
  shop: { try: Trade.tryOn, buy: Trade.buy, treats: Trade.buyTreats, handBack: Trade.handBack },
  staff: { createShop: Staff.createShop, removeShop, search, rename: Staff.rename },
};

async function act(player, character, view, order) {
  const actions = ACTIONS[view.mode];
  if (!Object.hasOwn(actions, order.action)) return;
  if (view.shopId && !Shops.isAt(player, view.shopId)) {
    Windows.close(player);
    inform(player, Locale.text("shops.left"), "warning");
    return;
  }
  if (view.mode !== "staff" && !Pets.isLoaded(character.id)) refuse("notReady");
  const text = await actions[order.action](player, character, order);
  Company.refresh(character.id);
  if (order.action !== "try") await Windows.refresh(player, text);
}

async function serve(player, raw) {
  const order = readOrder(raw);
  const view = Windows.of(player);
  const character = Characters.active(player);
  if (!isReady || !order || !view || !character) {
    if (!view) send(player, "close");
    return;
  }
  if (busy.has(player.id) || !orders.allow(limitKey(player))) {
    send(player, "settled", { text: Locale.text("tooFast") });
    return;
  }
  busy.add(player.id);
  try {
    await act(player, character, view, order);
  } catch (err) {
    await Windows.refresh(player, "", explain(err)).catch((failure) => {
      Windows.close(player);
      inform(player, explain(failure), "error");
    });
  } finally {
    busy.delete(player.id);
    send(player, "settled");
  }
}

async function open(player, view) {
  if (!openings.allow(limitKey(player))) return;
  try {
    const character = Characters.active(player) ?? refuse("noCharacter");
    if (!isReady || !Pets.isLoaded(character.id)) refuse("notReady");
    await Windows.show(player, view);
  } catch (err) {
    inform(player, explain(err), "error");
  }
}

function toggle(player) {
  if (!openings.allow(limitKey(player))) return;
  try {
    const character = Characters.active(player) ?? refuse("noCharacter");
    const pet = Pets.of(character.id) ?? refuse(isReady && Pets.isLoaded(character.id) ? "noPet" : "notReady");
    (pet.isOut ? Home.dismiss : Home.call)(player, character);
    Company.refresh(character.id);
    inform(player, Locale.text(pet.isOut ? "sentAway" : "called", { name: pet.name }), "success");
  } catch (err) {
    inform(player, explain(err), "error");
  }
}

function command(player, word) {
  if (word === "manage") return open(player, { mode: "staff" });
  if (word === "call") return toggle(player);
  return open(player, { mode: "home" });
}

async function arrive({ player, character }) {
  if (!isReady || !character) return;
  await Pets.load(player, character.id);
  Company.refresh(character.id);
}

async function leave(player, character) {
  if (player) Windows.close(player);
  if (!character) return;
  if (player) Company.leave(player, character.id);
  Errands.forget(character.id);
  await Pets.unload(character.id);
}

function noteAir(player, raw) {
  if (!isReady || !flights.allow(limitKey(player))) return;
  Company.noteFlight(player, readData(raw)?.isFlying === true);
}

function refreshHome(player) {
  if (Windows.of(player)?.mode === "home") Windows.refresh(player).catch(report);
}

function tick() {
  Errands.connect();
  Company.tick();
}

async function setUp() {
  await Tables.create();
  Kinds.setUp();
  Care.setUp();
  Company.setUp(refreshHome);
  Errands.setUp(Company.refresh);
  Gifts.setUp((players) => players.forEach(refreshHome));
  await Shops.setUp(safe((player, shopId) => open(player, { mode: "shop", shopId })));
  Setup.register({ remove: (player, order) => removeShop(player, null, order), open: (player) => open(player, { mode: "staff" }) });
  isReady = true;
  for (const session of Characters.sessions()) arrive(session).catch(report);
  setInterval(safe(tick), company.tickMs);
  setInterval(safe(Pets.saveAll), care.saveMs);
  console.info(`[${RESOURCE}] ${Kinds.all().length} kinds of pets, ${Shops.all().length} pet shops`);
}

function listGoods() {
  return [...Kinds.all().map(({ id, name }) => ({ id: `pet:${id}`, name })), { id: TREAT, name: Locale.text("treat.name") }];
}

function shutDown() {
  if (!isReady) return undefined;
  isReady = false;
  Company.clear();
  Care.cleanUp();
  Errands.disconnect();
  return Pets.saveAll();
}

Events.onClient(`${RESOURCE}:do`, safe(serve));
Events.onClient(`${RESOURCE}:close`, safe(Windows.forget));
Events.onClient(`${RESOURCE}:air`, safe(noteAir));

Events.on(
  "chatCommand",
  safe((player, message, typed) => {
    if (String(typed).toLowerCase() !== "pet") return undefined;
    const words = String(message ?? "").trim().toLowerCase().split(/\s+/).filter(Boolean);
    return command(player, words[0]?.replace(/^\//, "") === "pet" ? words[1] : words[0]);
  }),
);

Events.on("rw:character:ready", safe(arrive));
Events.on("rw:character:gone", safe(({ player, character }) => leave(player, character)));
Events.on("rw:session:gone", safe(({ player }) => leave(player, null)));
Events.on("playerDisconnected", safe((player) => leave(player, player ? Characters.active(player) : null)));
Events.on("rw:groups:changed", safe(Company.noteGroup));
Events.on("rw:combat:downed", safe(({ victim }) => Company.refresh(victim)));
Events.on("rw:combat:revived", safe(({ characterId }) => Company.refresh(characterId)));
Events.on("rw:post:sent", safe(Errands.sent));
Events.on("rw:post:delivered", safe(Errands.delivered));
Events.on(
  "resourceStop",
  safe((name) => (!name || name === RESOURCE ? shutDown() : setTimeout(safe(Errands.connect), 0))),
);

Core.when(RESOURCE, SERVICES, setUp);
Core.when(RESOURCE, ["display"], () => Display.offer({ module: RESOURCE, name: Locale.text("title"), goods: listGoods }));
