// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const Characters = Core.service("characters");
const Config = require("./config.js");
const Letters = require("./letters.js");
const Blocks = require("./blocks.js");
const Reports = require("./reports.js");
const Carriers = require("./carriers.js");
const Owls = require("./owls.js");
const Howlers = require("./howlers.js");
const Delivery = require("./delivery.js");
const Mailbox = require("./mailbox.js");
const Writing = require("./writing.js");
const Review = require("./review.js");
const Setup = require("./setup.js");
const { Locale, report, safe, send, accountOf } = require("./util.js");

const { RESOURCE } = Config;
const COMMAND = "post";
const ACTIONS = {
  keep: Mailbox.keep,
  discard: Mailbox.discard,
  block: Mailbox.block,
  unblock: Mailbox.unblock,
  report: Mailbox.reportLetter,
};
const STAFF_ACTIONS = { dismiss: Review.dismiss, suspend: Review.suspend, lift: Review.lift };

const inputs = Core.limiter({ amount: 12, windowMs: 5000 });
const openings = Core.limiter({ amount: 3, windowMs: 3000 });
const busy = new Set();
let isSetUp = false;

function reply(player, { error, message }) {
  if (error) send(player, "rw-post:error", { message: error });
  else if (message) send(player, "rw-post:done", { message });
}

async function sendState(player, character, name, tab) {
  const state = await Mailbox.read(player, character);
  if (!Characters.isActive(player, character.id)) return;
  const texts = name === "rw-post:open" ? { locale: Locale.code, texts: Locale.table("page."), tab } : {};
  send(player, name, { ...state, ...texts });
}

async function open(player, tab) {
  const character = Characters.active(player);
  if (!character) {
    player.sendChat(Locale.text("errors.noCharacter"));
    return;
  }
  if (isSetUp) await sendState(player, character, "rw-post:open", tab);
}

function openSafely(player, tab = "mailbox") {
  if (!openings.allow(player.id)) return;
  open(player, tab).catch((err) => {
    report(err);
    player.sendChat(Locale.text("errors.failed"));
  });
}

async function act(player, character, account, data) {
  const run = Object.hasOwn(ACTIONS, data?.action) ? ACTIONS[data.action] : null;
  if (!run) return;
  reply(player, await run(player, character, data));
  await sendState(player, character, "rw-post:state");
}

async function write(player, character, account, data) {
  const result = await Writing.write(player, character, account, data);
  if (result.error) {
    reply(player, result);
    return;
  }
  send(player, "rw-post:sent", { message: result.message });
  await sendState(player, character, "rw-post:state");
}

async function readLetter(player, character, account, data) {
  const result = await Mailbox.openLetter(player, character, data);
  if (result) reply(player, result);
}

async function review(player, character, account, data) {
  if (!(await Review.isAllowed(player))) return;
  const run = Object.hasOwn(STAFF_ACTIONS, data?.action) ? STAFF_ACTIONS[data.action] : null;
  if (run) reply(player, await run(account, data));
  send(player, "rw-post:reports", await Review.read(account));
}

function serve(run) {
  return (player, data) => {
    const character = Characters.active(player);
    const account = accountOf(player);
    if (!isSetUp || !character || !account) return;
    if (!inputs.allow(player.id) || busy.has(account)) {
      reply(player, { error: Locale.text("errors.tooFast") });
      return;
    }
    busy.add(account);
    run(player, character, account, data)
      .catch((err) => {
        report(err);
        reply(player, { error: Locale.text("errors.failed") });
      })
      .finally(() => busy.delete(account));
  };
}

async function setUp() {
  await Letters.setUp();
  await Blocks.setUp();
  await Reports.setUp();
  Delivery.setUp();
  Setup.register({ open: (player) => openSafely(player, "review") });
  Core.registerWindow(RESOURCE, {
    id: "mailbox",
    order: 230,
    name: Locale.text("window.name"),
    about: Locale.text("window.about"),
    open: (player) => openSafely(player),
  });
  isSetUp = true;
  for (const { player, character } of Characters.sessions()) if (character) await Delivery.notice(player, character.id).catch(report);
  console.info(`[${RESOURCE}] Owls fly ${Config.flight.letter / Config.MINUTE_MS} min with a letter, ${Config.flight.howler / Config.MINUTE_MS} min with a howler`);
}

Core.provide(RESOURCE, "post", { registerCarrier: Carriers.register });

Events.onClient("rw-post:write", serve(write));
Events.onClient("rw-post:read", serve(readLetter));
Events.onClient("rw-post:act", serve(act));
Events.onClient("rw-post:review", serve(review));

Events.on("rw:character:ready", safe(({ player, character }) => (isSetUp ? Delivery.notice(player, character.id) : null)));
Events.on("rw:character:gone", safe(({ player, character }) => {
  Howlers.disarm(character.id);
  Owls.leave(player.id);
  send(player, "rw-post:off", {});
}));
Events.on("playerDisconnected", safe((player) => {
  Owls.leave(player.id);
  inputs.forget(player.id);
  openings.forget(player.id);
}));

Events.on("chatCommand", (player, message, command) => {
  if (command.toLowerCase() === COMMAND) openSafely(player);
});

Events.on("resourceStop", (name) => {
  Carriers.forget(name);
  if (name !== RESOURCE) return;
  Howlers.clear();
  Owls.clear();
});

Core.when(RESOURCE, ["characters", "db", "money", "notify"], setUp);
