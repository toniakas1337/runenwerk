// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const HmpEmotes = Imports.get("hmp-emotes");

const ROOT = "/Game/";
const SHORT = /^[\w./-]+$/;
const ABILITY = /(^|\/)Abilities\//;

function longPath(stored) {
  if (stored.startsWith(ROOT)) return stored;
  const name = stored.slice(stored.lastIndexOf("/") + 1);
  return `${ROOT}${stored}.${name}${ABILITY.test(stored) ? "_C" : ""}`;
}

function shortPath(path) {
  const short = path.slice(ROOT.length, path.lastIndexOf("."));
  return SHORT.test(short) && longPath(short) === path ? short : path;
}

function list() {
  return HmpEmotes.emotes.list().map((emote) => emote.name);
}

function play(player, name) {
  return HmpEmotes.emotes.play(player, name);
}

function stop(player) {
  return HmpEmotes.emotes.stop(player);
}

async function favorites(player) {
  const names = new Map(HmpEmotes.emotes.list().map((emote) => [emote.path, emote.name]));
  const stored = await HmpEmotes.favorites.list(player);
  return [...new Set(stored.map((entry) => names.get(longPath(entry))).filter(Boolean))];
}

async function toggleFavorite(player, name) {
  const emote = HmpEmotes.emotes.get(name);
  if (!emote) return favorites(player);
  const stored = (await HmpEmotes.favorites.list(player)).filter((entry) => longPath(entry) === emote.path);
  for (const entry of stored.length ? stored : [shortPath(emote.path)]) await HmpEmotes.favorites.toggle(player, entry);
  return favorites(player);
}

module.exports = { list, play, stop, favorites, toggleFavorite };
