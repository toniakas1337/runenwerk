// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { RESOURCE } = require("./config.js");
const { Locale, Refusal, report, safe, refuse, plays, send, inform } = require("./base.js");
const Counters = require("./counters.js");
const Due = require("./due.js");
const Hand = require("./hand.js");
const Ledger = require("./ledger.js");
const Setup = require("./setup.js");
const Shop = require("./shop.js");
const Stock = require("./stock.js");
const Tables = require("./tables.js");
const Till = require("./till.js");
const Views = require("./views.js");
const Windows = require("./windows.js");

const Characters = Core.service("characters");
const Display = Core.service("display", ["offer"]);

const SERVICES = ["characters", "db", "notify", "inventory", "money", "world"];
const DATA_MAX = 2000;
const SETTLE_IN_MS = 4000;
const RESUME_MS = 600000;

const orders = Core.limiter({ amount: 16, windowMs: 4000 });
const openings = Core.limiter({ amount: 6, windowMs: 6000 });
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

function readOrder(raw) {
  if (typeof raw === "string" && raw.length > DATA_MAX) return null;
  try {
    const order = typeof raw === "string" ? JSON.parse(raw) : raw;
    return order && typeof order === "object" && typeof order.action === "string" ? order : null;
  } catch {
    return null;
  }
}

async function manage(player, run) {
  if (!(await Views.mayManage(player))) refuse("counters.notAllowed");
  return run();
}

async function closing(order, run) {
  const text = await run();
  Windows.closeCounter(order.id);
  return text;
}

function removeCounter(player, order) {
  return manage(player, () => closing(order, () => Counters.remove(player, order)));
}

const ACTIONS = {
  people: { invite: Hand.invite, look: () => ({ mode: "people" }) },
  waiting: { withdraw: Hand.withdraw },
  trade: { put: Hand.put, coins: Hand.coins, confirm: Hand.confirm },
  shop: { buy: Shop.buy },
  keeper: { stock: Stock.stock, price: Stock.setPrice, takeBack: Stock.takeBack, empty: Stock.emptyTill },
  staff: {
    create: (player, character, order) => manage(player, () => Counters.create(player, order)),
    assign: (player, character, order) => manage(player, () => closing(order, () => Counters.assign(player, order))),
    remove: (player, character, order) => removeCounter(player, order),
  },
};

async function act(player, character, view, order) {
  const actions = ACTIONS[view.mode];
  if (!Object.hasOwn(actions, order.action)) return;
  if (view.counterId && !Counters.isAt(player, view.counterId)) {
    Windows.close(player);
    inform(player, Locale.text("counters.left"), "warning");
    return;
  }
  const result = await actions[order.action](player, character, order, view.counterId);
  if (typeof result === "string") await Windows.refresh(player, result);
  else if (result) await Windows.show(player, result);
  if (view.counterId) Windows.refreshCounter(view.counterId, player);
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
    await Windows.refuse(player, explain(err)).catch((failure) => {
      Windows.close(player);
      inform(player, explain(failure), "error");
    });
  } finally {
    busy.delete(player.id);
    send(player, "settled");
  }
}

async function open(player, choose) {
  if (!openings.allow(limitKey(player))) return;
  try {
    const character = Characters.active(player) ?? refuse("noCharacter");
    if (!isReady) refuse("notReady");
    if (Hand.isBusy(character.id)) refuse("hand.pending");
    await Windows.show(player, await choose(character));
    Due.deliver(character.id).catch(report);
  } catch (err) {
    inform(player, explain(err), "error");
  }
}

function openCounter(player, counterId) {
  return open(player, async (character) => {
    const isKeeper = await Counters.isKeeper(player, character.id, Counters.demand(counterId));
    return { mode: isKeeper ? "keeper" : "shop", counterId };
  });
}

function openStaff(player) {
  return open(player, () => manage(player, () => ({ mode: "staff" })));
}

function command(player, name, word) {
  if (name === "trade") return open(player, () => ({ mode: "people" }));
  if (word === "manage") return openStaff(player);
  const counterId = Counters.nearest(player);
  if (counterId !== null) return openCounter(player, counterId);
  inform(player, Locale.text("counters.none"), "warning");
  return undefined;
}

function close(player) {
  const view = Windows.of(player);
  const character = Characters.active(player);
  Windows.forget(player);
  if (!view || !character) return;
  if (view.mode === "trade") Hand.cancel(character.id, "hand.cancelled");
  if (view.mode === "waiting") Hand.withdraw(player, character);
}

function leave(player, character) {
  if (!player) return;
  if (character) Hand.leave(character.id);
  Windows.close(player);
}

function arrive({ player, character }) {
  setTimeout(safe(() => (isReady && plays(player, character.id) ? Due.deliver(character.id) : undefined)), SETTLE_IN_MS);
}

async function setUp() {
  await Tables.create();
  await Ledger.flagBroken();
  await Counters.load();
  Hand.setUp(Windows);
  Counters.setUp(safe(openCounter));
  Setup.register({ create: (player, order) => manage(player, () => Counters.create(player, order)), remove: removeCounter, open: openStaff });
  isReady = true;
  setInterval(safe(Till.resume), RESUME_MS);
  for (const session of Characters.sessions()) if (session.character) arrive(session);
  console.info(`[${RESOURCE}] ${Counters.all().length} shop counters`);
  await Till.resume();
  await Ledger.sweep();
}

Events.onClient(`${RESOURCE}:do`, safe(serve));
Events.onClient(`${RESOURCE}:close`, safe(close));

Events.on(
  "chatCommand",
  safe((player, message, typed) => {
    const name = String(typed).toLowerCase();
    if (name !== "trade" && name !== "shop") return undefined;
    const words = String(message ?? "").trim().toLowerCase().split(/\s+/).filter(Boolean);
    return command(player, name, words[0]?.replace(/^\//, "") === name ? words[1] : words[0]);
  }),
);

Events.on("rw:character:ready", safe(arrive));
Events.on("rw:character:gone", safe(({ player, character }) => leave(player, character)));
Events.on("rw:session:gone", safe(({ player }) => leave(player, null)));
Events.on("playerDisconnected", safe((player) => leave(player, player ? Characters.active(player) : null)));

Core.when(RESOURCE, SERVICES, setUp);
Core.when(RESOURCE, ["display"], () => Display.offer({ module: RESOURCE, name: Locale.text("title"), goods: Stock.kinds }));
