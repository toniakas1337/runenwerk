// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const Config = require("./config.js");
const { Locale, safe, refuse, explain, isConnected, send, inform, may, readData } = require("./base.js");
const Catalogue = require("./catalogue.js");
const Goods = require("./goods.js");
const Lamp = require("./light.js");
const Models = require("./models.js");
const Setup = require("./setup.js");

const { RESOURCE } = Config;
const SERVICES = ["characters", "notify", "permissions"];
const PAGE_TEXTS = "page.";

const orders = Core.limiter({ amount: 20, windowMs: 5000 });
const signals = Core.limiter({ amount: 20, windowMs: 10000 });
const audience = new Map();
const windows = new Set();

function limitKey(player) {
  return String(player.accountId || player.id);
}

function describeSetup() {
  const { enabled, turning, fallback, light } = Config;
  return {
    locale: Locale.code,
    texts: Locale.table(PAGE_TEXTS),
    settings: { enabled, turning, fallback, light: light.enabled },
    models: Models.all(),
  };
}

function welcome(player) {
  if (!signals.allow(limitKey(player))) return;
  audience.set(player.id, player);
  send(player, "setup", describeSetup());
}

function broadcast() {
  const setup = describeSetup();
  for (const [id, player] of audience) {
    if (isConnected(player)) send(player, "setup", setup);
    else audience.delete(id);
  }
}

async function readView() {
  return { groups: await Goods.overview(), fallback: Config.fallback };
}

async function save(player, { id, model }) {
  const good = (await Goods.find(String(id ?? ""))) ?? refuse("unknownGood");
  Models.set(good.id, model);
  console.info(`[${RESOURCE}] Account ${player.accountId} chose ${model.path} for ${good.id}`);
  broadcast();
  return Locale.text("saved", { name: good.name });
}

async function reset(player, { id }) {
  const good = (await Goods.find(String(id ?? ""))) ?? refuse("unknownGood");
  Models.reset(good.id);
  console.info(`[${RESOURCE}] Account ${player.accountId} took the own model of ${good.id} away`);
  broadcast();
  return Locale.text("reset", { name: good.name });
}

async function catalogue(player) {
  send(player, "found", { paths: await Catalogue.list() });
  return "";
}

const ACTIONS = { save, reset, catalogue };

async function serve(player, raw) {
  const order = readData(raw);
  if (!windows.has(player.id)) {
    send(player, "close");
    return;
  }
  if (!Object.hasOwn(ACTIONS, order?.action)) return;
  if (!orders.allow(limitKey(player))) {
    send(player, "settled", { text: Locale.text("tooFast") });
    return;
  }
  try {
    if (!(await may(player))) refuse("notAllowed");
    const text = await ACTIONS[order.action](player, order);
    if (text) send(player, "state", { view: await readView(), text });
  } catch (err) {
    send(player, "state", { view: await readView(), error: explain(err) });
  } finally {
    send(player, "settled");
  }
}

async function open(player) {
  try {
    if (!(await may(player))) refuse("notAllowed");
    windows.add(player.id);
    send(player, "models", { locale: Locale.code, texts: Locale.table(PAGE_TEXTS), view: await readView() });
  } catch (err) {
    windows.delete(player.id);
    inform(player, explain(err), "warning");
  }
}

function light(player, raw) {
  const at = readData(raw);
  if (at && signals.allow(limitKey(player))) Lamp.put(player, at);
}

function leave(player) {
  if (!player) return;
  Lamp.putOut(player);
  if (windows.delete(player.id)) send(player, "close");
}

function forget(player) {
  leave(player);
  if (player) audience.delete(player.id);
}

Models.load();
Core.provide(RESOURCE, "display", { offer: Goods.offer });

Events.onClient(`${RESOURCE}:ready`, safe(welcome));
Events.onClient(`${RESOURCE}:do`, safe(serve));
Events.onClient(`${RESOURCE}:close`, safe((player) => windows.delete(player.id)));
Events.onClient(`${RESOURCE}:light`, safe(light));
Events.onClient(`${RESOURCE}:dark`, safe(Lamp.putOut));
Events.on("rw:character:gone", safe(({ player }) => leave(player)));
Events.on("rw:session:gone", safe(({ player }) => leave(player)));
Events.on("playerDisconnected", safe(forget));
Events.on(
  "resourceStop",
  safe((name) => {
    if (name && name !== RESOURCE) Goods.drop(name);
    else Lamp.putOutAll();
  }),
);

Core.when(RESOURCE, SERVICES, () => Setup.register(open));
