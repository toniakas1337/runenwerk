// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;

const RESOURCE = "rw-arrival";
const NOT_SHOWN = "notShown";
const SHOWN_MS = 3000;
const ANSWER_MS = 600000;

const Locale = Core.locale(RESOURCE);
const open = new Map();

function send(player, name, data = {}) {
  if (player.connected !== false) player.emit(`${RESOURCE}:${name}`, JSON.stringify(data));
}

function finish(player, answer) {
  const counter = open.get(player.id);
  if (!counter || counter.isAnswered) return;
  clearTimeout(counter.timer);
  if (answer === NOT_SHOWN) {
    open.delete(player.id);
    send(player, "wandOver");
  } else open.set(player.id, { ...counter, isAnswered: true });
  counter.resolve(answer);
}

function wait(player, ms, answer) {
  return setTimeout(() => finish(player, answer), ms);
}

function describe({ price, cash }) {
  return {
    price,
    cash,
    title: Locale.text("shop.text"),
    name: Locale.text("wand.scene.name"),
    text: Locale.text("wand.scene.text"),
    note: cash < price ? Locale.text("wand.scene.short") : "",
    action: Locale.text("wand.offer.yes"),
  };
}

function ask(player, offer) {
  if (!Core.has("display")) return Promise.resolve(NOT_SHOWN);
  shut(player);
  return new Promise((resolve) => {
    open.set(player.id, { resolve, isAnswered: false, timer: wait(player, SHOWN_MS, NOT_SHOWN) });
    send(player, "wand", describe(offer));
  });
}

function note(player, data) {
  const counter = open.get(player.id);
  if (!counter || counter.isAnswered) return;
  if (data?.answer === "shown") {
    clearTimeout(counter.timer);
    open.set(player.id, { ...counter, timer: wait(player, ANSWER_MS, false) });
  } else if (data?.answer === NOT_SHOWN) finish(player, NOT_SHOWN);
  else finish(player, data?.answer === "yes");
}

function celebrate(player) {
  if (!open.has(player.id)) return;
  open.delete(player.id);
  send(player, "wandBought", { text: Locale.text("wand.scene.bought") });
}

function shut(player) {
  finish(player, false);
  if (open.delete(player.id)) send(player, "wandOver");
}

module.exports = { NOT_SHOWN, ask, note, celebrate, shut };
