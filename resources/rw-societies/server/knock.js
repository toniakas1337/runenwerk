// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { knock } = require("./config.js");
const { Locale, refuse, plays, limitKey } = require("./base.js");
const Asking = require("./asking.js");
const Blocks = require("./blocks.js");
const Entrance = require("./entrance.js");
const Room = require("./room.js");
const Store = require("./store.js");
const Words = require("./words.js");

const attempts = Core.limiter({ amount: knock.attempts, windowMs: knock.windowMs });
const waiting = new Set();

function answering(player, password) {
  return Entrance.within(player, Store.all()).find((society) => society.password && Words.isSame(society.password, password) && Room.membersInside(society).length > 0);
}

function askInside(society, name) {
  const question = {
    title: Locale.text("knock.askTitle"),
    text: Locale.text("knock.ask", { name }),
    yes: Locale.text("knock.yes"),
    no: Locale.text("knock.no"),
  };
  const answers = Room.membersInside(society).map((visit) => Asking.ask(visit, question, knock.answerMs));
  return new Promise((resolve, reject) => {
    for (const answer of answers) answer.then((isWelcome) => (isWelcome ? resolve(true) : undefined), reject);
    Promise.all(answers).then(() => resolve(false), reject);
  });
}

async function letIn(player, character, society) {
  if (!(await askInside(society, character.name))) return { isDone: false };
  if (!plays(player, character.id) || !Entrance.within(player, [society]).length || !Room.membersInside(society).length) return { isDone: false };
  await Blocks.check(player, character.id);
  Room.enter(player, character.id, society, society.members.has(character.id) ? "member" : "guest");
  return { isDone: true };
}

async function start(player, character, order) {
  const password = Words.clean(order.password);
  if (!password) refuse("knock.empty");
  if (!attempts.allow(limitKey(player))) refuse("knock.quiet");
  await Blocks.check(player, character.id);
  const society = waiting.has(character.id) ? null : answering(player, password);
  const text = Locale.text("knock.done");
  if (!society) return { text };
  waiting.add(character.id);
  return { text, run: () => letIn(player, character, society).finally(() => waiting.delete(character.id)) };
}

module.exports = { start };
