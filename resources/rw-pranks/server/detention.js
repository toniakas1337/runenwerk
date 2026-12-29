// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { RESOURCE, MINUTE_MS, detention: settings } = require("./config.js");
const { Locale, logError, refuse, run, attempt, inform, announce } = require("./base.js");
const { toDateTime, toMs } = require("./time.js");
const Reputation = require("./reputation.js");
const Spots = require("./spots.js");

const Characters = Core.service("characters");
const Db = Core.service("db");

const EARLY_MS = 500;

const owed = new Map();
const working = new Map();

async function load() {
  const rows = await Db.query("SELECT id, character_id, catcher_name, given_at FROM rw_pranks_detention WHERE ended_at IS NULL ORDER BY id");
  for (const row of rows) {
    owed.set(Number(row.character_id), { id: Number(row.id), catcher: String(row.catcher_name), givenAt: toMs(row.given_at), done: 0 });
  }
}

function end(characterId, ending) {
  const entry = owed.get(characterId);
  if (!entry) return;
  owed.delete(characterId);
  run(() => Db.query("UPDATE rw_pranks_detention SET ended_at = ?, ending = ? WHERE id = ?", [toDateTime(Date.now()), ending, entry.id]));
}

function lapsesAt({ givenAt }) {
  return givenAt + (Spots.has(Spots.DETENTION) ? settings.lapse : Math.min(settings.lapse, settings.withoutPlace));
}

function find(characterId) {
  const entry = owed.get(characterId);
  if (!entry) return null;
  if (Date.now() < lapsesAt(entry)) return entry;
  end(characterId, "lapsed");
  return null;
}

async function give(character, catcher) {
  if (find(character.id)) return false;
  const givenAt = Date.now();
  const row = await Db.query("INSERT INTO rw_pranks_detention (character_id, catcher_name, given_at) VALUES (?, ?, ?)", [character.id, catcher.name, toDateTime(givenAt)]);
  owed.set(character.id, { id: Number(row.insertId), catcher: catcher.name, givenAt, done: 0 });
  return true;
}

function describe(characterId) {
  const entry = find(characterId);
  if (!entry) return null;
  return {
    catcher: entry.catcher,
    hasPlace: Spots.has(Spots.DETENTION),
    minutes: Math.max(1, Math.ceil((lapsesAt(entry) - Date.now()) / MINUTE_MS)),
    done: entry.done,
    cups: settings.cups,
    seconds: settings.cup / 1000,
  };
}

function begin(player, character) {
  if (!find(character.id)) refuse("detention.none");
  working.set(player.id, { characterId: character.id, since: Date.now() });
  if (settings.clip) attempt(() => player.playClip?.(settings.clip, { loop: true }));
  return describe(character.id);
}

function pause(player) {
  if (!working.delete(player.id) || !settings.clip) return;
  if (player.connected !== false && player.clip?.path === settings.clip) attempt(() => player.stopClip());
}

function polish(player, character) {
  const work = working.get(player.id);
  const entry = find(character.id);
  if (!entry || work?.characterId !== character.id) refuse("detention.none");
  if (!Spots.isAt(player, Spots.DETENTION)) refuse("detention.left");
  const now = Date.now();
  if (now - work.since < settings.cup - EARLY_MS) refuse("detention.sloppy");
  const done = entry.done + 1;
  owed.set(character.id, { ...entry, done });
  working.set(player.id, { ...work, since: now });
  if (done < settings.cups) return describe(character.id);
  pause(player);
  end(character.id, "done");
  inform(player, Locale.text("detention.done"), "success");
  announce("rw:pranks:detentionDone", { characterId: character.id });
  return null;
}

function remind(player, character) {
  const entry = describe(character.id);
  if (entry?.hasPlace) inform(player, Locale.text("detention.remind"), "warning");
}

function sendOff(target, character, catcher) {
  Reputation.remember(character.id, "chronicle.firstDetention", { catcher: catcher.name, catcherId: catcher.id }, "firstDetention");
  if (!Characters.isActive(target, character.id)) return;
  const hasPlace = Spots.has(Spots.DETENTION);
  inform(target, hasPlace ? Locale.text("detention.given") : Locale.plural("detention.givenWithoutPlace", Math.ceil(settings.withoutPlace / MINUTE_MS)), "warning");
}

async function impose(target, character, catcher) {
  try {
    if (!(await give(character, catcher))) return false;
    sendOff(target, character, catcher);
    console.info(`[${RESOURCE}] Detention for character ${character.id}`);
    return true;
  } catch (err) {
    logError(err);
    return false;
  }
}

module.exports = { load, impose, describe, begin, polish, pause, remind, isOwed: (characterId) => Boolean(find(characterId)) };
