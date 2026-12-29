// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const Characters = Core.service("characters");
const PvpService = Core.service("pvp");
const SpellsService = Core.service("spells");
const Loadout = require("./loadout.js");
const Target = require("./target.js");
const Guard = require("./guard.js");

const RESOURCE = "rw-duel";
const CM_PER_METRE = 100;
const SECOND_MS = 1000;
const MINUTE_MS = 60000;
const WATCH_MS = 1000;
const RULE = "duel-only";
const PRIORITY = 2000;
const RULE_GUARD = "duel-guard";
const PRIORITY_GUARD = 4000;
const COUNTDOWN = "countdown";
const RUNNING = "running";
const PAIRING = { hostile: true, aim: "lock", defeat: "kneel" };
const CARD = "rw-duel:card";
const OFF = { kind: "off" };
const COLOR = 0x8fc4ffff;
const ABORTED = "result.aborted";
const DEFAULTS = {
  radiusM: 8,
  answerS: 30,
  cooldownS: 60,
  countdownS: 5,
  maxDistanceM: 40,
  durationMin: 5,
  earshotM: 30,
  duelOnly: true,
  spells: ["Expelliarmus", "Depulso", "Descendo", "Flipendo"],
  keys: { accept: "j", decline: "n" },
};
const KEY = /^[a-z0-9]{1,10}$/;
const REQUEST = "rw-duel:request";
const CHALLENGER = "a";
const CHALLENGED = "b";
const FOUGHT = ["win", "forfeit", "draw"];
const OUTCOMES = {
  win: { hasWinner: true, sentence: "announce.win" },
  forfeit: { hasWinner: true, sentence: "announce.forfeit" },
  draw: { card: "result.draw", sentence: "announce.draw" },
  distance: { card: ABORTED, sentence: "announce.distance" },
  gone: { card: ABORTED, sentence: "announce.gone" },
  death: { card: ABORTED, sentence: "announce.death" },
  fault: { card: ABORTED, sentence: "" },
};

const Locale = Core.locale(RESOURCE);
const config = Core.config(RESOURCE, DEFAULTS);
const radius = readNumber("radiusM") * CM_PER_METRE;
const answerTime = readNumber("answerS") * SECOND_MS;
const cooldown = readNumber("cooldownS") * SECOND_MS;
const countdown = readNumber("countdownS") * SECOND_MS;
const maxDistance = readNumber("maxDistanceM") * CM_PER_METRE;
const duration = readNumber("durationMin") * MINUTE_MS;
const earshot = readNumber("earshotM") * CM_PER_METRE;
const duelOnly = config.duelOnly !== false;
const keys = { accept: readKey("accept"), decline: readKey("decline") };
const pageTexts = { locale: Locale.code, texts: Locale.table("page.") };

const pending = new Map();
const duels = new Map();
const cooldowns = new Map();
const inputs = Core.limiter({ amount: 4, windowMs: 3000 });
let lastNumber = 0;

function readNumber(name) {
  return Number(config[name]) > 0 ? Number(config[name]) : DEFAULTS[name];
}

function readKey(name) {
  const key = String(config.keys?.[name] ?? "").toLowerCase();
  return KEY.test(key) ? key : DEFAULTS.keys[name];
}

function report(err) {
  console.error(`[${RESOURCE}] ${err.stack ?? err}`);
}

function attempt(player, run) {
  run().catch((err) => {
    report(err);
    say(player, Locale.text("error.failed"));
  });
}

function safe(run) {
  return (...values) => {
    try {
      run(...values);
    } catch (err) {
      report(err);
    }
  };
}

function isConnected(player) {
  return player.connected !== false;
}

function say(player, text) {
  if (isConnected(player)) player.sendChat(text);
}

function show(player, data) {
  if (isConnected(player)) player.emit(CARD, JSON.stringify({ ...pageTexts, ...data }));
}

function hide(player) {
  if (isConnected(player)) player.emit(CARD, JSON.stringify(OFF));
}

function sideOf(pair, playerId) {
  return pair.a.player.id === playerId ? pair.a : pair.b;
}

function opposite(pair, playerId) {
  return pair.a.player.id === playerId ? pair.b : pair.a;
}

function noteCooldown({ a, b }) {
  const now = Date.now();
  for (const [key, until] of cooldowns) {
    if (until <= now) cooldowns.delete(key);
  }
  cooldowns.set(`${a.character.id}:${b.character.id}`, now + cooldown);
}

function blocksMe(player) {
  if (duels.has(player.id)) return Locale.text("challenge.inDuel");
  const opened = pending.get(player.id);
  if (opened?.a.player.id === player.id) return Locale.text("challenge.alreadyChallenging");
  if (opened) return Locale.text("challenge.alreadyChallenged");
  if (SpellsService.isLocked(player)) return Locale.text("challenge.selfLocked");
  return "";
}

function blocksOpponent(me, opponent) {
  const name = opponent.character.name;
  if (duels.has(opponent.player.id)) return Locale.text("challenge.opponentInDuel", { name });
  if (pending.has(opponent.player.id)) return Locale.text("challenge.opponentBusy", { name });
  if (SpellsService.isLocked(opponent.player)) return Locale.text("challenge.opponentLocked", { name });
  const remaining = Math.ceil(((cooldowns.get(`${me.character.id}:${opponent.character.id}`) ?? 0) - Date.now()) / SECOND_MS);
  if (remaining > 0) return Locale.plural("challenge.cooldown", remaining, { name });
  return "";
}

function isBlocked(side) {
  return !isConnected(side.player) || SpellsService.isLocked(side.player);
}

function blocksStart(a, b) {
  if (isBlocked(a) || isBlocked(b)) return Locale.text("start.locked");
  if (!Target.isNear(a.player, b.player, radius)) return Locale.text("start.tooFar");
  return "";
}

function dissolve(opened) {
  clearTimeout(opened.timer);
  pending.delete(opened.a.player.id);
  pending.delete(opened.b.player.id);
  noteCooldown(opened);
  hide(opened.a.player);
  hide(opened.b.player);
}

function expire(playerId) {
  const opened = pending.get(playerId);
  if (!opened) return;
  dissolve(opened);
  say(opened.a.player, Locale.text("challenge.unanswered", { name: opened.b.character.name }));
  say(opened.b.player, Locale.text("challenge.expired", { name: opened.a.character.name }));
}

function challenge(player, words) {
  const character = Characters.active(player);
  if (!character) return say(player, Locale.text("challenge.noCharacter"));
  const reason = blocksMe(player);
  if (reason) return say(player, reason);
  const found = Target.search(player, words.join(" "), radius);
  if (found.reason) return say(player, found.reason);
  const a = { player, character };
  const b = { player: found.player, character: found.character };
  const block = blocksOpponent(a, b);
  if (block) return say(player, block);
  const opened = { a, b, timer: setTimeout(safe(() => expire(player.id)), answerTime) };
  pending.set(a.player.id, opened);
  pending.set(b.player.id, opened);
  show(a.player, { kind: "challenging", name: b.character.name, remaining: answerTime, keys });
  show(b.player, { kind: "challenged", name: a.character.name, remaining: answerTime, keys });
  say(b.player, Locale.text("challenge.received", { name: a.character.name }));
}

function accept(player) {
  const opened = pending.get(player.id);
  if (opened?.b.player.id !== player.id) return say(player, Locale.text("challenge.none"));
  const { a, b } = opened;
  dissolve(opened);
  const reason = blocksStart(a, b);
  if (!reason) return begin(a, b);
  for (const side of [a, b]) say(side.player, reason);
}

function decline(player, onlyAs) {
  const opened = pending.get(player.id);
  const role = opened?.a.player.id === player.id ? CHALLENGER : CHALLENGED;
  if (!opened || (onlyAs && onlyAs !== role)) return say(player, Locale.text("challenge.noneOpen"));
  const { a, b } = opened;
  dissolve(opened);
  if (role === CHALLENGER) say(b.player, Locale.text("challenge.withdrawn", { name: a.character.name }));
  else say(a.player, Locale.text("challenge.declined", { name: b.character.name }));
}

function forfeit(player) {
  const duel = duels.get(player.id);
  if (!duel) return say(player, Locale.text("forfeit.none"));
  end(duel, "forfeit", sideOf(duel, player.id));
}

function record(duel) {
  duels.set(duel.a.player.id, duel);
  duels.set(duel.b.player.id, duel);
  return duel;
}

function find(number, playerId) {
  const duel = duels.get(playerId);
  return duel?.number === number ? duel : null;
}

function equip(number, side) {
  Loadout.give(side.player, side.character)
    .then((set) => {
      if (find(number, side.player.id) && isConnected(side.player)) side.player.emit("rw-duel:set", JSON.stringify({ set }));
    })
    .catch(report);
}

function begin(a, b) {
  const number = ++lastNumber;
  const duel = record({
    number,
    a,
    b,
    phase: COUNTDOWN,
    start: 0,
    timer: setTimeout(safe(() => go(number, a.player.id)), countdown),
    watch: setInterval(safe(() => watch(number, a.player.id)), WATCH_MS),
  });
  for (const side of [a, b]) {
    show(side.player, { kind: COUNTDOWN, name: opposite(duel, side.player.id).character.name, remaining: countdown });
    equip(number, side);
  }
}

function go(number, playerId) {
  const duel = find(number, playerId);
  if (!duel) return;
  const { a, b } = duel;
  if (isBlocked(a) || isBlocked(b) || !Pvp.setPair(a.player, b.player, PAIRING)) {
    end(duel, "fault");
    for (const side of [a, b]) say(side.player, Locale.text("start.failed"));
    return;
  }
  for (const side of [a, b]) side.player.setHealthRecovery?.(false);
  const timer = setTimeout(safe(() => runOut(number, playerId)), duration);
  const running = record({ ...duel, phase: RUNNING, start: Date.now(), timer });
  for (const side of [a, b]) {
    const opponent = opposite(running, side.player.id);
    show(side.player, { kind: RUNNING, name: opponent.character.name, opponent: opponent.player.id, remaining: duration });
  }
}

function runOut(number, playerId) {
  const duel = find(number, playerId);
  if (duel) end(duel, "draw");
}

function watch(number, playerId) {
  const duel = find(number, playerId);
  if (!duel) return;
  const gone = [duel.a, duel.b].find((side) => !isConnected(side.player));
  if (gone) return end(duel, "gone", gone);
  if (Target.isApart(duel.a.player, duel.b.player, maxDistance)) end(duel, "distance");
}

function separate(a, b) {
  if (isConnected(a) && isConnected(b)) Pvp.setPair(a, b, null);
  for (const player of [a, b]) {
    if (isConnected(player)) player.setHealthRecovery?.(true);
  }
}

function verdict(kind, side, loser) {
  const outcome = OUTCOMES[kind];
  if (!outcome.hasWinner) return Locale.text(outcome.card);
  return Locale.text(side === loser ? "result.lost" : "result.won");
}

function announce(duel, kind, loser) {
  const { a, b } = duel;
  const winner = loser ? opposite(duel, loser.player.id).character.name : "";
  const key = OUTCOMES[kind].sentence;
  const sentence = key ? Locale.text(key, { a: a.character.name, b: b.character.name, winner, loser: loser?.character.name }) : "";
  const listeners = sentence ? Target.bystanders([a.player, b.player], earshot) : [];
  for (const player of listeners) Chat.sendToPlayer(player, sentence, { author: Locale.text("chat.author"), color: COLOR });
  const seconds = duel.start ? Math.round((Date.now() - duel.start) / SECOND_MS) : 0;
  const who = `character ${a.character.id} (${a.character.name}) against character ${b.character.id} (${b.character.name})`;
  const result = loser ? `${kind}, lost by ${loser.character.name}` : kind;
  console.info(`[${RESOURCE}] ${new Date().toISOString()} ${who}, ${seconds} s: ${sentence ? result : "not fought"}`);
}

function publish(duel, kind, loser) {
  if (!duel.start || !FOUGHT.includes(kind)) return;
  const result = {
    a: duel.a.character.id,
    b: duel.b.character.id,
    outcome: kind,
    winner: loser ? opposite(duel, loser.player.id).character.id : null,
    loser: loser?.character.id ?? null,
    seconds: Math.round((Date.now() - duel.start) / SECOND_MS),
  };
  Promise.resolve(Events.emit("rw:duel:ended", result)).catch(report);
}

function end(duel, kind, loser) {
  const { a, b } = duel;
  if (duels.get(a.player.id) !== duel) return;
  clearTimeout(duel.timer);
  clearInterval(duel.watch);
  duels.delete(a.player.id);
  duels.delete(b.player.id);
  noteCooldown(duel);
  if (duel.phase === RUNNING) {
    separate(a.player, b.player);
    Guard.spare([a.player.id, b.player.id]);
  }
  for (const side of [a, b]) {
    show(side.player, { kind: "end", name: opposite(duel, side.player.id).character.name, line: verdict(kind, side, loser) });
    Loadout.take(side.player, side.character).catch(report);
  }
  announce(duel, kind, loser);
  safe(publish)(duel, kind, loser);
}

function leave(player) {
  const opened = pending.get(player.id);
  if (opened) {
    dissolve(opened);
    say(opposite(opened, player.id).player, Locale.text("challenge.gone", { name: sideOf(opened, player.id).character.name }));
  }
  const duel = duels.get(player.id);
  if (duel) end(duel, "gone", sideOf(duel, player.id));
}

function decide(hit) {
  const duel = duels.get(hit.victim);
  if (duel?.phase === RUNNING && opposite(duel, hit.victim).player.id === hit.attacker) return true;
  return duelOnly ? false : undefined;
}

function protect(hit) {
  return Guard.decide(hit, duels, RUNNING);
}

function repair(player, character) {
  Loadout.repair(player, character).catch(report);
}

function setUp() {
  const spells = Loadout.setUp(Array.isArray(config.spells) ? config.spells : DEFAULTS.spells);
  PvpService.registerRule({ id: RULE, module: RESOURCE, priority: PRIORITY, decide });
  PvpService.registerRule({ id: RULE_GUARD, module: RESOURCE, priority: PRIORITY_GUARD, decide: protect });
  for (const session of Characters.sessions()) {
    if (session.character) repair(session.player, session.character);
  }
  const hits = duelOnly ? "blocked" : "as the server has them set";
  console.info(`[${RESOURCE}] Duel spells: ${spells.join(", ")}. Hits outside a duel: ${hits}`);
}

const COMMANDS = new Map([
  ["duel", challenge],
  ["accept", accept],
  ["decline", (player) => decline(player, "")],
  ["forfeit", forfeit],
]);
const REQUESTS = new Map([
  ["challenge", (player) => challenge(player, [])],
  ["accept", accept],
  ["decline", (player) => decline(player, CHALLENGED)],
  ["withdraw", (player) => decline(player, CHALLENGER)],
  ["forfeit", forfeit],
]);

Events.on("chatCommand", (player, message, command) => {
  const run = COMMANDS.get(String(command).toLowerCase());
  if (!run || !inputs.allow(player.id)) return;
  const words = String(message).trim().split(/\s+/).slice(1);
  attempt(player, async () => run(player, words));
});

Events.onClient(REQUEST, (player, data) => {
  const run = typeof data?.action === "string" ? REQUESTS.get(data.action) : null;
  if (!run || !inputs.allow(player.id)) return;
  attempt(player, async () => run(player));
});

Events.on(
  "pvpDefeat",
  safe((victim, winner) => {
    const duel = duels.get(victim?.id);
    if (duel?.phase !== RUNNING || opposite(duel, victim.id).player.id !== winner?.id) return;
    end(duel, "win", sideOf(duel, victim.id));
  }),
);

Events.on(
  "playerDied",
  safe((player) => {
    const duel = duels.get(player?.id);
    if (duel) end(duel, "death");
  }),
);

Events.on("rw:character:ready", ({ player, character }) => repair(player, character));
Events.on("rw:character:gone", safe(({ player }) => leave(player)));
Events.on("rw:session:gone", safe(({ player }) => leave(player)));
Events.on("playerDisconnect", safe(leave));
Events.on("playerDisconnected", safe(leave));

Core.when(RESOURCE, ["characters", "groups", "meta", "spells", "pvp"], setUp);

Events.on(
  "resourceStop",
  safe((name) => {
    if (name !== RESOURCE) return;
    for (const duel of new Set(duels.values())) end(duel, "fault");
  }),
);
