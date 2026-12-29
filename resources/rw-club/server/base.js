// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const Notify = Core.service("notify");
const { RESOURCE } = require("./config.js");

const CHAT_COLOR = 0xf4dfa4ff;
const UNSEEN = /[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u2069\ufeff\s]+/g;

const Locale = Core.locale(RESOURCE);

class Refusal extends Error {}

function refuse(key, values) {
  throw new Refusal(Locale.text(key, values));
}

function logError(err) {
  console.error(`[${RESOURCE}] ${err?.stack ?? err}`);
}

function run(task) {
  return Promise.resolve().then(task).catch(logError);
}

function safe(task) {
  return (...values) => {
    run(() => task(...values));
  };
}

function isOnline(player) {
  return Boolean(player) && player.connected !== false;
}

function send(player, name, data) {
  if (isOnline(player)) player.emit(name, JSON.stringify(data));
}

function inform(player, text, kind) {
  if (!isOnline(player)) return;
  try {
    Notify.info(player, { title: Locale.text("title"), text, kind });
  } catch (err) {
    logError(err);
  }
}

function chat(player, text) {
  if (isOnline(player)) Chat.sendToPlayer(player, text, { author: Locale.text("title"), color: CHAT_COLOR });
}

function chatAll(text) {
  Chat.sendToAll(text, { author: Locale.text("title"), color: CHAT_COLOR });
}

function clean(value) {
  return typeof value === "string" ? value.replace(UNSEEN, " ").trim() : "";
}

module.exports = { Locale, Refusal, refuse, logError, run, safe, isOnline, send, inform, chat, chatAll, clean };
