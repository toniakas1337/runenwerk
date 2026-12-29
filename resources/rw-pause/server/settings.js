// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;

const RESOURCE = "rw-pause";
const PAGES = ["map", "inventory", "gear", "talents", "quests", "collections", "challenges", "mail", "settings"];
const QUIT = "quit";
const HOTKEYS = ["map", "inventory", "gear"];
const LINES = ["house", "year", "place", "online", "purse", "lesson", "restart"];
const KEY = /^[a-z0-9]{1,12}$/;
const WINDOW = /^[a-z0-9][a-z0-9-]*\/[a-z0-9][a-z0-9-]*$/;

const config = Core.config(RESOURCE, {
  entries: [
    ["map", "inventory", "gear"],
    ["rw-school/book", "rw-chronicle/journal", "rw-post/mailbox"],
    ["rw-handbook/handbook", "rw-handbook/rules", "rw-handbook/report"],
    ["settings", QUIT],
  ],
  lockedPages: ["talents", "quests", "collections", "challenges", "mail"],
  keys: { map: "m", inventory: "i", gear: "" },
  live: Object.fromEntries(LINES.map((line) => [line, true])),
});

function readList(value) {
  return (Array.isArray(value) ? value : []).map(String);
}

function warnUnknown(what, names) {
  if (names.length) console.warn(`[${RESOURCE}] Unknown ${what} in the settings: ${names.join(", ")}`);
}

function readKey(page) {
  const key = String(config.keys?.[page] ?? "").toLowerCase();
  return KEY.test(key) && !lockedPages.includes(page) ? key : "";
}

function isEntry(id) {
  return id === QUIT || PAGES.includes(id) || WINDOW.test(id);
}

const wantedLocks = readList(config.lockedPages);
const lockedPages = wantedLocks.filter((page) => PAGES.includes(page));
const wantedGroups = (Array.isArray(config.entries) ? config.entries : []).map(readList);
const groups = wantedGroups.map((ids) => ids.filter((id) => isEntry(id) && !lockedPages.includes(id)));
const keys = Object.fromEntries(HOTKEYS.map((page) => [page, readKey(page)]));

warnUnknown("pages", wantedLocks.filter((page) => !PAGES.includes(page)));
warnUnknown("entries", wantedGroups.flat().filter((id) => !isEntry(id)));

module.exports = { RESOURCE, QUIT, PAGES, lockedPages, groups, keys, shows: (line) => config.live?.[line] !== false };
