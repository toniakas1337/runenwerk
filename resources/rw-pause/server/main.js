// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { RESOURCE, lockedPages, keys } = require("./settings.js");
const Letter = require("./letter.js");

const Characters = Core.service("characters");
const Locale = Core.locale(RESOURCE);

const ID_MAX = 64;

const queries = Core.limiter({ amount: 8, windowMs: 4000 });
const openings = Core.limiter({ amount: 4, windowMs: 3000 });

function start(run) {
  run().catch((err) => console.error(`[${RESOURCE}] ${err.stack ?? err}`));
}

function send(player, name, data) {
  if (player.connected !== false) player.emit(name, JSON.stringify(data));
}

async function readLetter(player) {
  const character = Characters.active(player);
  if (!character) return null;
  const letter = await Letter.read(player, character);
  return Characters.isActive(player, character.id) ? letter : null;
}

async function sendState(player) {
  const letter = await readLetter(player);
  if (!letter) return;
  send(player, "rw-pause:state", {
    ...letter,
    keys,
    lockedPages,
    locale: Locale.code,
    texts: Locale.table("page."),
    clientTexts: Locale.table("client."),
  });
}

async function sendLetter(player) {
  const letter = await readLetter(player);
  if (letter) send(player, "rw-pause:letter", letter);
}

async function openWindow(player, raw) {
  const id = typeof raw?.id === "string" ? raw.id.slice(0, ID_MAX) : "";
  if (id && Characters.active(player)) await Letter.openWindow(player, id);
}

function forget(player) {
  queries.forget(player.id);
  openings.forget(player.id);
}

Events.onClient("rw-pause:ready", (player) => {
  if (queries.allow(player.id)) start(() => sendState(player));
});
Events.onClient("rw-pause:query", (player) => {
  if (queries.allow(player.id)) start(() => sendLetter(player));
});
Events.onClient("rw-pause:open", (player, data) => {
  if (openings.allow(player.id)) start(() => openWindow(player, data));
});

Events.on("rw:character:ready", ({ player }) => start(() => sendState(player)));
Events.on("rw:character:gone", ({ player }) => send(player, "rw-pause:off", {}));
Events.on("rw:session:gone", ({ player }) => send(player, "rw-pause:off", {}));
Events.on("playerDisconnected", forget);

Core.when(RESOURCE, ["characters"], () => {
  for (const { player, character } of Characters.sessions()) if (character) start(() => sendState(player));
});

Events.on("resourceStart", (name) => {
  if (name !== RESOURCE) return;
  const bindings = Object.entries(keys).map(([page, key]) => `${page} ${key || "off"}`).join(", ");
  console.info(`[${RESOURCE}] Esc opens the letter. Keys: ${bindings}. Locked pages of the game: ${lockedPages.join(", ") || "none"}`);
});
