// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { knock: settings } = require("./config.js");
const { Locale, report, refuse, inform, plays } = require("./base.js");
const Inside = require("./inside.js");
const Lodgings = require("./lodgings.js");

const Notify = Core.service("notify");

const waiting = new Map();
const pauses = Core.limiter({ amount: 1, windowMs: settings.pauseMs });

function askHost({ player }, name) {
  const question = { title: Locale.text("knock.title"), text: Locale.text("knock.question", { name }), yes: Locale.text("knock.yes"), no: Locale.text("knock.no") };
  return Promise.resolve(Notify.ask(player, question)).catch((err) => {
    report(err);
    return null;
  });
}

function hear(hosts, name) {
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(null), settings.answerMs);
    const answers = hosts.map(async (host) => {
      const answer = await askHost(host, name);
      if (answer !== true) return answer;
      if (Inside.of(host.player) !== host) return null;
      clearTimeout(timer);
      resolve(true);
      return true;
    });
    Promise.all(answers).then((all) => {
      clearTimeout(timer);
      resolve(all.includes(false) ? false : null);
    });
  });
}

async function at(player, character, lodging) {
  if (waiting.has(player.id)) return;
  if (!pauses.allow(character.id)) refuse("knock.pause");
  const hosts = Inside.within(lodging.id).filter(({ role, isMoving }) => role === Inside.RESIDENT && !isMoving);
  if (!hosts.length) {
    inform(player, Locale.text("knock.nobody", { title: lodging.title }));
    return;
  }
  const visit = {};
  waiting.set(player.id, visit);
  try {
    inform(player, Locale.text("knock.knocked", { title: lodging.title }));
    const answer = await hear(hosts, character.name);
    if (waiting.get(player.id) !== visit || !plays(player, character.id)) return;
    if (answer !== true) refuse(answer === false ? "knock.declined" : "knock.silence");
    await Inside.enter(player, character, Lodgings.demand(lodging.id), Inside.GUEST);
  } finally {
    if (waiting.get(player.id) === visit) waiting.delete(player.id);
  }
}

module.exports = { at, forget: (player) => waiting.delete(player.id) };
