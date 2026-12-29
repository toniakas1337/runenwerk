// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const Characters = Core.service("characters");
const Emotes = Core.service("emotes");
const Permissions = Core.service("permissions");
const Defaults = require("./defaults");
const Data = require("./data");

const RESOURCE = "rw-menu";
const ACTIONS = new Set([
  "main-menu",
  "emotes",
  "hud",
  "voice",
  "stop-emote",
  "wand",
  "gait",
  "duel-challenge",
  "duel-accept",
  "duel-decline",
  "duel-withdraw",
  "duel-forfeit",
  "curfew-catch",
  "pranks-catch",
]);
const EMOTE_ACTIONS = ["emotes", "stop-emote"];
const DUEL_CHOICES = [["duel-challenge"], ["duel-accept", "duel-decline"], ["duel-withdraw"], ["duel-forfeit"]];
const ID = /^[a-z0-9][a-z0-9-]{0,31}$/;
const COMMAND = /^\/\S.{0,78}$/;
const KEY = /^[a-z0-9]{1,12}$/;
const EMOTE = /^[a-z0-9_-]{1,24}$/;
const NAME_MAX = 32;
const SECTIONS_MAX = 6;
const PER_SECTION = 8;

const config = Core.config(RESOURCE, Defaults);
const Locale = Core.locale(RESOURCE);

function readKey(value, fallback) {
  const key = String(value ?? fallback).toLowerCase();
  return key === "" || KEY.test(key) ? key : fallback;
}

function readNames(prefix) {
  return new Map(Object.entries(Locale.table(prefix)));
}

function readName(raw, names) {
  const own = String(raw?.name ?? "").trim();
  return (own || names.get(String(raw?.id ?? "")) || "").slice(0, NAME_MAX);
}

function readSection(raw, names) {
  return { id: String(raw?.id ?? ""), name: readName(raw, names) };
}

function readEntry(raw, names) {
  const entry = {
    id: String(raw?.id ?? ""),
    name: readName(raw, names),
    section: String(raw?.section ?? ""),
    key: readKey(raw?.key, ""),
    staffOnly: raw?.staffOnly === true,
  };
  if (!ID.test(entry.id) || !entry.name) return null;
  if (typeof raw.command === "string" && COMMAND.test(raw.command)) return { ...entry, command: raw.command };
  if (emotes.has(raw.emote)) return { ...entry, command: `/e ${emotes.get(raw.emote)}` };
  return ACTIONS.has(raw.action) ? { ...entry, action: raw.action } : null;
}

function readList(value, names) {
  return (Array.isArray(value) ? value : []).map((raw) => readEntry(raw, names)).filter(Boolean);
}

function readLabels(value) {
  const given = value && typeof value === "object" && !Array.isArray(value) ? Object.entries(value) : [];
  const labels = given
    .map(([name, label]) => [name, typeof label === "string" ? label.trim().slice(0, NAME_MAX) : ""])
    .filter(([name, label]) => EMOTE.test(name) && label);
  return Object.fromEntries(labels);
}

const emoteLabels = readLabels(config.emoteLabels);
const emotes = new Map(Object.entries(config.emotes ?? {}).filter(([, name]) => typeof name === "string" && EMOTE.test(name)));
const keys = {
  wheel: readKey(config.keys?.wheel, "x"),
  menu: readKey(config.keys?.menu, "f2"),
  emotes: readKey(config.keys?.emotes, "f6"),
  stopEmote: readKey(config.keys?.stopEmote, "c"),
};
const sectionNames = readNames("sections.");
const sections = (Array.isArray(config.sections) ? config.sections : [])
  .map((raw) => readSection(raw, sectionNames))
  .filter((section) => ID.test(section.id) && section.name)
  .slice(0, SECTIONS_MAX);
const all = readList(config.entries, readNames("entries."));
const entries = all.filter((entry) => sections.some((section) => section.id === entry.section));
const shortcuts = readList(config.shortcuts, readNames("shortcuts."));

const queries = Core.limiter({ amount: 4, windowMs: 3000 });
const emoteQueries = Core.limiter({ amount: 4, windowMs: 3000 });
const emoteChoices = Core.limiter({ amount: 10, windowMs: 3000 });
const emoteStops = Core.limiter({ amount: 3, windowMs: 2000 });

function start(run) {
  run().catch((err) => console.error(`[${RESOURCE}] ${err.stack ?? err}`));
}

function send(player, name, data) {
  player.emit(name, JSON.stringify(data));
}

function isStillThere(player, character) {
  return Characters.isActive(player, character.id);
}

function pick(list, isStaff) {
  const hasEmotes = Core.has("emotes");
  return list
    .filter((entry) => (isStaff || !entry.staffOnly) && (hasEmotes || !EMOTE_ACTIONS.includes(entry.action)))
    .map(({ staffOnly, ...entry }) => entry);
}

function mostAtOnce(section) {
  const own = entries.filter((entry) => entry.section === section.id);
  const duels = DUEL_CHOICES.map((actions) => own.filter((entry) => actions.includes(entry.action)).length);
  return own.length - duels.reduce((sum, amount) => sum + amount, 0) + Math.max(...duels);
}

function checkRoom() {
  for (const { id, section } of all) {
    if (!sections.some((known) => known.id === section)) console.warn(`[${RESOURCE}] The entry "${id}" is missing in the wheel: there is no section "${section}"`);
  }
  for (const section of sections) {
    const most = mostAtOnce(section);
    if (most > PER_SECTION) console.warn(`[${RESOURCE}] The section "${section.id}" can hold ${PER_SECTION} entries, up to ${most} are set`);
  }
}

async function sendState(player) {
  const character = Characters.active(player);
  if (!character) return;
  const isStaff = Core.has("permissions") && (await Permissions.roles(player)).length > 0;
  if (!isStillThere(player, character)) return;
  const own = pick(entries, isStaff);
  const hasEmotes = Core.has("emotes");
  send(player, "rw-menu:state", {
    keys: hasEmotes ? keys : { ...keys, emotes: "", stopEmote: "" },
    hasEmotes,
    sections: sections.filter((section) => own.some((entry) => entry.section === section.id)),
    entries: own,
    shortcuts: pick(shortcuts, isStaff),
    locale: Locale.code,
    texts: Locale.table("page."),
    clientTexts: Locale.table("client."),
  });
}

async function sendData(player) {
  const character = Characters.active(player);
  if (!character) return;
  const data = await Data.read(player, character);
  if (isStillThere(player, character)) send(player, "rw-menu:data", data);
}

async function sendEmotes(player) {
  const character = Characters.active(player);
  if (!character || !Core.has("emotes")) return;
  const favorites = await Emotes.favorites(player);
  if (isStillThere(player, character)) send(player, "rw-menu:emotes", { names: Emotes.list(), labels: emoteLabels, favorites });
}

async function playEmote(player, name) {
  if (Characters.active(player) && Core.has("emotes")) await Emotes.play(player, name);
}

async function toggleFavorite(player, name) {
  if (!Characters.active(player) || !Core.has("emotes")) return;
  await Emotes.toggleFavorite(player, name);
  await sendEmotes(player);
}

async function answer(player) {
  await sendState(player);
  await sendData(player);
}

Events.onClient("rw-menu:ready", (player) => {
  if (queries.allow(player.id)) start(() => sendState(player));
});
Events.onClient("rw-menu:query", (player) => {
  if (queries.allow(player.id)) start(() => answer(player));
});
Events.onClient("rw-menu:emotes-query", (player) => {
  if (emoteQueries.allow(player.id)) start(() => sendEmotes(player));
});
Events.onClient("rw-menu:emote-play", (player, choice) => {
  if (emoteChoices.allow(player.id)) start(() => playEmote(player, String(choice?.name ?? "")));
});
Events.onClient("rw-menu:emote-favorite", (player, choice) => {
  if (emoteChoices.allow(player.id)) start(() => toggleFavorite(player, String(choice?.name ?? "")));
});
Events.onClient("rw-menu:stop-emote", (player) => {
  if (emoteStops.allow(player.id) && Characters.active(player) && Core.has("emotes")) Emotes.stop(player);
});

Events.on("rw:character:ready", ({ player }) => start(() => sendState(player)));
Events.on("rw:character:gone", ({ player }) => send(player, "rw-menu:off", {}));

Events.on("resourceStart", (name) => {
  if (name !== RESOURCE) return;
  const bindings = Object.entries(keys).map(([purpose, key]) => `${purpose} ${key || "off"}`).join(", ");
  console.info(`[${RESOURCE}] Keys: ${bindings}. ${entries.length} entries in ${sections.length} sections.`);
  checkRoom();
});
