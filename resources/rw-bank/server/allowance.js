// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const Characters = Core.service("characters");
const Groups = Core.service("groups");
const Meta = Core.service("meta");
const Money = Core.service("money");

const RESOURCE = "rw-bank";
const PLAYTIME = "rw-bank:playtime";
const TEACHER = "teacher";
const MINUTE_MS = 60000;

const Locale = Core.locale(RESOURCE);
const config = Core.config(RESOURCE, { allowance: 3, intervalMin: 60 });
const allowance = Number.isInteger(config.allowance) && config.allowance >= 0 ? config.allowance : 3;
const intervalMin = Number.isInteger(config.intervalMin) && config.intervalMin > 0 ? config.intervalMin : 60;

const states = new Map();
let isRunning = false;

function count(value) {
  return Number.isInteger(value) && value > 0 ? value : 0;
}

async function read(character) {
  if (states.has(character.id)) return states.get(character.id);
  const state = (await Meta.get(character.id, PLAYTIME)) ?? {};
  return { minutes: count(state.minutes), payouts: count(state.payouts) };
}

async function remember(character, state) {
  states.set(character.id, state);
  await Meta.set(character.id, PLAYTIME, state);
}

async function book(player, character, number) {
  const reference = `${RESOURCE}:allowance:${character.id}:${number}`;
  const earlier = await Money.transaction(reference);
  if (earlier) {
    console.warn(`[${RESOURCE}] The transaction ${reference} already existed (${earlier.status}), it is not repeated`);
    if (earlier.status === "pending") await Money.discard(reference, "Allowance scheduled again");
    return earlier.status === "completed";
  }
  const account = await Money.account(player);
  if (account.characterId !== character.id) throw new Error(`Account ${account.number} does not belong to character ${character.id}`);
  await Money.credit(account.id, allowance, { module: RESOURCE, reference, memo: Locale.text("allowance.memo") });
  return true;
}

async function payOut(player, character, state) {
  const number = state.payouts + 1;
  const isBooked = await book(player, character, number);
  await remember(character, { minutes: isBooked ? state.minutes - intervalMin : state.minutes, payouts: number });
  if (!isBooked) return;
  player.sendChat(Locale.plural("allowance.paid", allowance));
  console.info(`[${RESOURCE}] Character ${character.id}: allowance ${allowance}, payout ${number}`);
}

async function tally(player, character) {
  if (await Groups.has(player, TEACHER)) return;

  const earlier = await read(character);
  const state = { ...earlier, minutes: earlier.minutes + 1 };
  await remember(character, state);
  if (state.minutes >= intervalMin && Characters.isActive(player, character.id)) await payOut(player, character, state);
}

async function tick() {
  const present = Characters.sessions().filter(({ character }) => character);
  await Promise.all(present.map(({ player, character }) =>
    tally(player, character).catch((err) => console.error(`[${RESOURCE}] Playtime of character ${character.id}: ${err.stack ?? err}`)),
  ));

  const active = new Set(present.map(({ character }) => character.id));
  for (const id of [...states.keys()]) {
    if (!active.has(id)) states.delete(id);
  }
}

setInterval(() => {
  if (isRunning || allowance === 0) return;
  isRunning = true;
  tick()
    .catch((err) => console.error(`[${RESOURCE}] ${err.stack ?? err}`))
    .finally(() => {
      isRunning = false;
    });
}, MINUTE_MS);

Events.on("resourceStart", (name) => {
  if (name && name !== RESOURCE) return;
  console.info(
    allowance === 0
      ? `[${RESOURCE}] The allowance is switched off`
      : `[${RESOURCE}] Allowance: ${allowance} galleons per ${intervalMin} played minutes`,
  );
});
