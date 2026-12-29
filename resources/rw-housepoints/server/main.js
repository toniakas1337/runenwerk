// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;

const Characters = Core.service("characters");
const Groups = Core.service("groups");
const House = Core.service("house");
const Permissions = Core.service("permissions");

const RESOURCE = "rw-housepoints";
const REASON_MIN = 5;
const REASON_MAX = 120;
const HOUSE_COLORS = new Map([
  ["gryffindor", 0xe2574cff],
  ["hufflepuff", 0xf0c75eff],
  ["ravenclaw", 0x6fb6ffff],
  ["slytherin", 0x5fc98bff],
]);
const ROLES = new Map([["prefect", { group: "prefect" }]]);

const Locale = Core.locale(RESOURCE);

const config = Core.config(RESOURCE, { maxPoints: 50, cooldownS: 20 });
const maxPoints = Number.isInteger(config.maxPoints) && config.maxPoints > 0 ? config.maxPoints : 50;
const cooldown = (Number(config.cooldownS) > 0 ? Number(config.cooldownS) : 20) * 1000;

const lastAward = new Map();
let running = 0;

function report(err) {
  console.error(`[${RESOURCE}] ${err.stack ?? err}`);
}

function start(player, run) {
  run().catch((err) => {
    report(err);
    player.sendChat(Locale.text("failed"));
  });
}

function readWords(message) {
  return String(message ?? "").trim().split(/\s+/).slice(1);
}

function findHouse(word) {
  const prefix = String(word ?? "").toLowerCase();
  if (!prefix) return null;
  return [...HOUSE_COLORS.keys()].find((house) => house.startsWith(prefix)) ?? null;
}

function nameHouse(house) {
  return HOUSE_COLORS.has(house) ? Locale.text(`houses.${house}`) : house;
}

async function showStandings(player) {
  const standings = (await House.standings()).sort((a, b) => b.points - a.points);
  const line = standings.map(({ house, points }) => `${nameHouse(house)} ${points}`).join(", ");
  player.sendChat(Locale.text("standings", { standings: line }));
}

async function readRight(player) {
  if (await Permissions.can(player, "housepoints")) return "all";
  if (await Groups.has(player, "teacher")) return "all";
  if (await Groups.has(player, "prefect")) return "deduct";
  return null;
}

async function awardHouse(player, words) {
  const character = Characters.active(player);
  const right = character ? await readRight(player) : null;
  if (!right) {
    player.sendChat(Locale.text("award.forbidden"));
    return;
  }
  const house = findHouse(words[0]);
  const amount = Number(words[1]);
  const reason = words.slice(2).join(" ").slice(0, REASON_MAX);
  if (!house || !Number.isInteger(amount) || amount === 0 || Math.abs(amount) > maxPoints || reason.length < REASON_MIN) {
    player.sendChat(Locale.text("award.usage", { max: maxPoints }));
    return;
  }
  if (right === "deduct" && amount > 0) {
    player.sendChat(Locale.text("award.deductOnly"));
    return;
  }
  const remaining = cooldown - (Date.now() - (lastAward.get(character.id) ?? 0));
  if (remaining > 0) {
    player.sendChat(Locale.plural("award.cooldown", Math.ceil(remaining / 1000)));
    return;
  }
  const points = (await House.standings()).find((row) => row.house === house)?.points ?? 0;
  if (points + amount < 0) {
    player.sendChat(Locale.plural("award.tooFew", points, { house: nameHouse(house) }));
    return;
  }

  lastAward.set(character.id, Date.now());
  running += 1;
  await House.award(house, amount, {
    module: RESOURCE,
    actor: player,
    reason,
    reference: `${RESOURCE}:${character.id}:${Date.now().toString(36)}:${running}`,
  });
  const values = { house: nameHouse(house), reason };
  const text = amount > 0 ? Locale.plural("award.given", amount, values) : Locale.plural("award.deducted", -amount, values);
  Chat.sendToAll(text, { author: character.name, color: HOUSE_COLORS.get(house) });
  console.info(`[${RESOURCE}] Character ${character.id}: ${house} ${amount} (${reason})`);
}

function announce(data) {
  try {
    Promise.resolve(Events.emit("rw:housepoints:awarded", data)).catch(report);
  } catch (err) {
    report(err);
  }
}

async function award(characterId, amount, { module, actor, reason, reference }) {
  const house = await House.of(characterId);
  if (!house) return false;
  await House.award(house, amount, { module, actor, reason, reference });
  const by = actor ? (Characters.active(actor)?.id ?? null) : null;
  announce({ characterId, house, amount, reason, by });
  return true;
}

async function setRole(player, command, role, words) {
  if (!(await Permissions.can(player, "prefect"))) {
    player.sendChat(Locale.text("role.forbidden"));
    return;
  }
  const target = Characters.find(words[0] || "", player);
  const character = target ? Characters.active(target) : null;
  const wanted = String(words[1] ?? "").toLowerCase();
  if (!character || !["on", "off"].includes(wanted)) {
    player.sendChat(Locale.text("role.usage", { command }));
    return;
  }
  if (wanted === "on") await Groups.set(character.id, role.group, 1, RESOURCE);
  else await Groups.remove(character.id, role.group);
  const values = { name: character.name, role: Locale.text(`roles.${role.group}`) };
  player.sendChat(Locale.text(wanted === "on" ? "role.on" : "role.off", values));
  if (target.id !== player.id) target.sendChat(Locale.text(wanted === "on" ? "role.onTarget" : "role.offTarget", values));
  console.info(`[${RESOURCE}] Character ${character.id}: ${role.group} ${wanted} by account ${player.accountId}`);
}

Core.provide(RESOURCE, "housepoints", { award });

Events.on("chatCommand", (player, message, command) => {
  const name = command.toLowerCase();
  const words = readWords(message);
  if (ROLES.has(name)) {
    start(player, () => setRole(player, name, ROLES.get(name), words));
    return;
  }
  if (name !== "housepoints" && name !== "cup") return;
  start(player, () => (words.length ? awardHouse(player, words) : showStandings(player)));
});

Events.on("resourceStart", (name) => {
  if (name === RESOURCE) console.info(`[${RESOURCE}] At most ${maxPoints} points per award`);
});
