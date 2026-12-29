// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const Characters = Core.service("characters");
const Db = Core.service("db");
const Money = Core.service("money");
const WorldService = Core.service("world");
const Permissions = Core.service("permissions");
const Setup = require("./setup.js");

const RESOURCE = "rw-bank";
const CM_PER_METER = 100;
const RADIUS_CM = 300;
const COUNTER_LIMIT = 30;
const AMOUNT_MAX = 9999999;
const MEMO_MAX = 60;
const HISTORY_ROWS = 12;
const YAW_MS = 1500;
const NAME = /^[\p{L}\p{N}][\p{L}\p{N} .'-]{0,23}$/u;
const NUMBER = /^HMP-[0-9A-Z]{1,13}$/;
const FOREIGN_ACCOUNT = /^(.+)'s account$/;
const AMOUNT_MISSING = "page.errors.amountMissing";
const INSUFFICIENT = "page.errors.insufficient";
const INSUFFICIENT_CASH = "page.errors.insufficientCash";
const TOO_FAST = "counter.tooFast";
const FAILED = "page.errors.failed";
const ERRORS = new Map([
  ["money:insufficient", INSUFFICIENT],
  ["money:insufficient-cash", INSUFFICIENT_CASH],
  ["money:busy", "counter.busy"],
  ["money:no-access", "counter.noAccess"],
  ["money:no-account", "counter.noAccount"],
]);
const MEMOS = new Map([
  ["Shop purchase", "memos.shopPurchase"],
  ["Shop sale", "memos.shopSale"],
]);

const Locale = Core.locale(RESOURCE);
const config = Core.config(RESOURCE, { rangeM: 6, mapMarker: true, characterModel: "PrivateGoblinBanker" });
const range = (Number(config.rangeM) > 0 ? Number(config.rangeM) : 6) * CM_PER_METER;
const hasMapMarker = config.mapMarker !== false;

const counters = new Map();
const opened = new Map();
const waiting = new Map();
const busy = new Set();
const inputs = Core.limiter({ amount: 6, windowMs: 3000 });
let unregisters = [];
let characterModel = "";
let markers = [];

function start(run) {
  run().catch((err) => console.error(`[${RESOURCE}] ${err.stack ?? err}`));
}

function attempt(player, run) {
  run().catch((err) => {
    console.error(`[${RESOURCE}] ${err.stack ?? err}`);
    player.sendChat(Locale.text("counter.failedLog"));
  });
}

function send(player, name, data) {
  player.emit(name, JSON.stringify(data));
}

async function canManage(player) {
  return Core.has("permissions") && Permissions.can(player, "world");
}

async function loadCounters() {
  await Db.query(
    `CREATE TABLE IF NOT EXISTS rw_bank_counters (
       name VARCHAR(24) NOT NULL PRIMARY KEY,
       area_id VARCHAR(64) NOT NULL,
       x DOUBLE NOT NULL,
       y DOUBLE NOT NULL,
       z DOUBLE NOT NULL,
       yaw DOUBLE NOT NULL DEFAULT 0
     )`,
  );
  await Db.query("ALTER TABLE rw_bank_counters ADD COLUMN IF NOT EXISTS yaw DOUBLE NOT NULL DEFAULT 0");
  const rows = await Db.query("SELECT name, area_id, x, y, z, yaw FROM rw_bank_counters ORDER BY name");
  counters.clear();
  for (const row of rows) {
    counters.set(row.name, { x: Number(row.x), y: Number(row.y), z: Number(row.z), area: row.area_id, yaw: Number(row.yaw) });
  }
}

async function saveCounter(name, place) {
  await Db.query(
    `INSERT INTO rw_bank_counters (name, area_id, x, y, z, yaw) VALUES (?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE area_id = VALUES(area_id), x = VALUES(x), y = VALUES(y), z = VALUES(z), yaw = VALUES(yaw)`,
    [name, place.area, place.x, place.y, place.z, place.yaw],
  );
  counters.set(name, place);
}

async function deleteCounter(name) {
  await Db.query("DELETE FROM rw_bank_counters WHERE name = ?", [name]);
  counters.delete(name);
}

function register(name, place) {
  return WorldService.registerSpot({
    id: `bankcounter:${name}`,
    module: RESOURCE,
    name: Locale.text("spot.name"),
    text: Locale.text("spot.text"),
    place,
    radius: RADIUS_CM,
    character: characterModel ? { model: characterModel } : null,
    run: (player) => attempt(player, () => openCounter(player)),
  });
}

function setMarker(name, place) {
  return WorldService.setMarker({ id: `bank:${name}`, module: RESOURCE, name: Locale.text("marker.name"), place });
}

function setUpCounters() {
  for (const unregister of unregisters) unregister();
  for (const name of markers) WorldService.removeMarker(`bank:${name}`, RESOURCE);

  unregisters = [...counters].map(([name, place]) => register(name, place));
  markers = hasMapMarker ? [...counters.keys()] : [];
  for (const name of markers) start(() => setMarker(name, counters.get(name)));
}

function isAtCounter(player) {
  const here = player.position;
  const area = player.location()?.areaId;
  if (!here || !area) return false;
  return [...counters.values()].some(
    (place) => place.area === area && Math.hypot(here.x - place.x, here.y - place.y, here.z - place.z) <= range,
  );
}

async function fetchAccount(player, character) {
  const account = await Money.account(player);
  if (account.characterId !== character.id) throw new Error(`Account ${account.number} does not belong to character ${character.id}`);
  return account;
}

function nameAccount(account) {
  const owner = String(account.name).match(FOREIGN_ACCOUNT);
  return owner ? Locale.text("counter.accountOf", { name: owner[1] }) : String(account.name);
}

function nameTransfer(isIncoming, memo) {
  if (memo) return Locale.text(isIncoming ? "history.transferInMemo" : "history.transferOutMemo", { memo });
  return Locale.text(isIncoming ? "history.transferIn" : "history.transferOut");
}

function label(transaction, isIncoming) {
  if (transaction.kind === "deposit") return Locale.text("history.deposit");
  if (transaction.kind === "withdraw") return Locale.text("history.withdraw");
  const memo = MEMOS.has(transaction.memo) ? Locale.text(MEMOS.get(transaction.memo)) : transaction.memo;
  if (transaction.kind === "transfer") return nameTransfer(isIncoming, memo);
  return memo || Locale.text(isIncoming ? "history.credit" : "history.debit");
}

function describe(transaction, account) {
  const isIncoming = transaction.toAccount === account.id;
  return {
    amount: isIncoming ? transaction.amount : -transaction.amount,
    text: label(transaction, isIncoming),
    at: transaction.at,
  };
}

async function readState(player, character) {
  const account = await fetchAccount(player, character);
  const [cash, history] = await Promise.all([
    Money.cash(player),
    Money.history(account.id, HISTORY_ROWS),
  ]);
  return {
    name: character.name,
    number: account.number,
    balance: account.balance,
    cash,
    history: history.filter((transaction) => transaction.status === "completed").map((transaction) => describe(transaction, account)),
  };
}

async function openCounter(player) {
  const character = Characters.active(player);
  if (!character) {
    player.sendChat(Locale.text("counter.noCharacter"));
    return;
  }
  const state = await readState(player, character);
  if (!Characters.isActive(player, character.id)) return;
  opened.set(player.id, character.id);
  send(player, "rw-bank:open", { ...state, locale: Locale.code, texts: Locale.table("page.") });
}

function openByCommand(player) {
  if (!isAtCounter(player)) {
    player.sendChat(Locale.text("counter.onlyAtCounter"));
    return;
  }
  attempt(player, () => openCounter(player));
}

function closeCounter(player, message) {
  opened.delete(player.id);
  send(player, "rw-bank:off", { message });
}

function reject(player, message) {
  send(player, "rw-bank:error", { message });
}

async function confirm(player, character, message) {
  try {
    send(player, "rw-bank:state", { ...(await readState(player, character)), message });
  } catch (err) {
    console.error(`[${RESOURCE}] State after the transaction of character ${character.id}: ${err.stack ?? err}`);
    closeCounter(player, Locale.text("counter.reopen", { message }));
  }
}

function readAmount(value) {
  const amount = Number(value);
  return Number.isInteger(amount) && amount >= 1 && amount <= AMOUNT_MAX ? amount : 0;
}

function readMemo(value) {
  return String(value ?? "").replace(/\s+/g, " ").trim().slice(0, MEMO_MAX);
}

async function deposit(player, character, data) {
  const amount = readAmount(data?.amount);
  if (!amount) {
    reject(player, Locale.text(AMOUNT_MISSING));
    return;
  }
  if (amount > (await Money.cash(player))) {
    reject(player, Locale.text(INSUFFICIENT_CASH));
    return;
  }
  const account = await fetchAccount(player, character);
  await Money.deposit(player, account.id, amount);
  await confirm(player, character, Locale.plural("counter.deposited", amount));
}

async function withdraw(player, character, data) {
  const amount = readAmount(data?.amount);
  if (!amount) {
    reject(player, Locale.text(AMOUNT_MISSING));
    return;
  }
  const account = await fetchAccount(player, character);
  if (amount > account.balance) {
    reject(player, Locale.text(INSUFFICIENT));
    return;
  }
  await Money.withdraw(player, account.id, amount);
  await confirm(player, character, Locale.plural("counter.withdrawn", amount));
}

async function readOrder(account, data) {
  const amount = readAmount(data?.amount);
  if (!amount) return { error: Locale.text(AMOUNT_MISSING) };

  const number = String(data?.number ?? "").trim().toUpperCase();
  if (!NUMBER.test(number)) return { error: Locale.text("page.errors.notANumber") };

  const target = await Money.accountByNumber(number);
  if (!target) return { error: Locale.text("counter.noAccount") };
  if (target.id === account.id) return { error: Locale.text("counter.ownAccount") };
  if (!target.active || target.currency !== account.currency) {
    return { error: Locale.text("counter.closedAccount") };
  }
  if (amount > account.balance) return { error: Locale.text(INSUFFICIENT) };
  return { target, amount, memo: readMemo(data?.memo) };
}

async function check(player, character, data) {
  const order = await readOrder(await fetchAccount(player, character), data);
  if (order.error) {
    reject(player, order.error);
    return;
  }
  send(player, "rw-bank:confirm", {
    recipient: nameAccount(order.target),
    number: order.target.number,
    amount: order.amount,
    memo: order.memo,
  });
}

function notifyRecipient(target, character, amount) {
  try {
    const recipient = Characters.playerOf(target.characterId);
    if (recipient) recipient.sendChat(Locale.plural("counter.received", amount, { name: character.name }));
  } catch (err) {
    console.error(`[${RESOURCE}] Notice to account ${target.number}: ${err.stack ?? err}`);
  }
}

async function transfer(player, character, data) {
  const account = await fetchAccount(player, character);
  const order = await readOrder(account, data);
  if (order.error) {
    reject(player, order.error);
    return;
  }
  if (!(await Money.canAccess(player, account.id, "transfer"))) {
    reject(player, Locale.text(ERRORS.get("money:no-access")));
    return;
  }

  const { target, amount, memo } = order;
  await Money.transfer(account.id, target.id, amount, { module: RESOURCE, actor: player, memo });
  console.info(`[${RESOURCE}] Character ${character.id}: ${amount} from ${account.number} to ${target.number}`);
  if (target.characterId) notifyRecipient(target, character, amount);
  await confirm(player, character, Locale.plural("counter.transferred", amount, { recipient: nameAccount(target) }));
}

function reportError(player, err) {
  const known = ERRORS.get(err?.code);
  if (!known) console.error(`[${RESOURCE}] ${err.stack ?? err}`);
  reject(player, Locale.text(known ?? FAILED));
}

function serve(player, run, data) {
  if (!inputs.allow(player.id)) {
    reject(player, Locale.text(TOO_FAST));
    return;
  }

  const character = Characters.active(player);
  if (!character || opened.get(player.id) !== character.id) {
    closeCounter(player, "");
    return;
  }
  if (!isAtCounter(player)) {
    closeCounter(player, Locale.text("counter.left"));
    return;
  }
  if (busy.has(player.id)) {
    reject(player, Locale.text(ERRORS.get("money:busy")));
    return;
  }

  busy.add(player.id);
  run(player, character, data)
    .catch((err) => reportError(player, err))
    .finally(() => busy.delete(player.id));
}

function fold(name) {
  return name.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/ß/g, "ss");
}

function tidy(given) {
  return typeof given === "string" ? given.trim().replace(/\s+/g, " ") : "";
}

function findName(name) {
  const folded = fold(name);
  return [...counters.keys()].find((known) => fold(known) === folded);
}

async function setCounter(player, given, yaw) {
  const name = tidy(given);
  if (!NAME.test(name)) return { error: Locale.text("setup.counter.badName") };
  const known = findName(name);
  const here = player.position;
  const area = player.location()?.areaId;
  if (!here || !area) return { error: Locale.text("staff.noArea") };
  if (!known && counters.size >= COUNTER_LIMIT) return { error: Locale.text("staff.limit", { limit: COUNTER_LIMIT }) };
  if (known && known !== name) await deleteCounter(known);
  await saveCounter(name, { x: here.x, y: here.y, z: here.z, area, yaw: Number.isFinite(yaw) ? yaw : 0 });
  setUpCounters();
  console.info(`[${RESOURCE}] Counter ${name} set by account ${player.accountId} (${area})`);
  return { text: Locale.text("staff.saved", { name }) };
}

async function removeCounter(player, given) {
  const name = findName(tidy(given));
  if (!name) return { error: Locale.text("staff.unknown", { name: tidy(given) }) };
  await deleteCounter(name);
  setUpCounters();
  console.info(`[${RESOURCE}] Counter ${name} removed by account ${player.accountId}`);
  return { text: Locale.text("staff.removed", { name }) };
}

async function placeCounter(player, yaw) {
  const name = waiting.get(player.id);
  if (!name) return;
  waiting.delete(player.id);
  if (!(await canManage(player))) return;

  const { text, error } = await setCounter(player, name, yaw);
  player.sendChat(text ?? error);
}

function showList(player) {
  if (!counters.size) {
    player.sendChat(Locale.text("staff.none"));
    return;
  }
  for (const [name, place] of counters) {
    player.sendChat(`${name}: ${place.area} (${Math.round(place.x)}, ${Math.round(place.y)}, ${Math.round(place.z)})`);
  }
}

async function manage(player, words) {
  if (!(await canManage(player))) {
    player.sendChat(Locale.text("staff.notAllowed"));
    return;
  }
  const [given, ...rest] = words;
  const word = given.toLowerCase();
  const name = tidy(rest.join(" "));
  if (word === "list") {
    showList(player);
    return;
  }
  if (word === "set" && NAME.test(name)) {
    waiting.set(player.id, name);
    send(player, "rw-bank:yaw", {});
    setTimeout(() => attempt(player, () => placeCounter(player, 0)), YAW_MS);
    return;
  }
  if (word === "remove" && name) {
    const { text, error } = await removeCounter(player, name);
    player.sendChat(text ?? error);
    return;
  }
  player.sendChat(Locale.text("staff.usage"));
}

async function setUp() {
  await loadCounters();
  characterModel = typeof config.characterModel === "string" && config.characterModel && Character.isAllowed(config.characterModel) ? config.characterModel : "";
  setUpCounters();
  Setup.register({ counters, may: canManage, set: setCounter, remove: removeCounter });
  if (config.characterModel && !characterModel) console.warn(`[${RESOURCE}] The game does not allow the character model ${config.characterModel}, the counters stay without a character`);
  console.info(
    `[${RESOURCE}] ${counters.size ? `Bank counters: ${[...counters.keys()].join(", ")}` : "No bank counter set yet"}, ` +
      `/bank works within ${range / CM_PER_METER} m`,
  );
}

function readWords(message, command) {
  const words = String(message ?? "").trim().split(/\s+/).filter(Boolean);
  return words[0]?.replace(/^\//, "").toLowerCase() === command ? words.slice(1) : words;
}

function forget(player) {
  waiting.delete(player.id);
  opened.delete(player.id);
  busy.delete(player.id);
}

Events.onClient("rw-bank:deposit", (player, data) => serve(player, deposit, data));
Events.onClient("rw-bank:withdraw", (player, data) => serve(player, withdraw, data));
Events.onClient("rw-bank:check", (player, data) => serve(player, check, data));
Events.onClient("rw-bank:transfer", (player, data) => serve(player, transfer, data));
Events.onClient("rw-bank:close", (player) => opened.delete(player.id));
Events.onClient("rw-bank:yaw", (player, data) => {
  if (inputs.allow(player.id)) attempt(player, () => placeCounter(player, Number(data?.yaw)));
});

Events.on("rw:character:gone", ({ player }) => {
  if (opened.has(player.id)) closeCounter(player, "");
  forget(player);
});
Events.on("rw:session:gone", ({ player }) => forget(player));
Events.on("playerDisconnected", forget);

Events.on("chatCommand", (player, message, command) => {
  const name = command.toLowerCase();
  if (name !== "bank") return;

  const words = readWords(message, name);
  if (words.length) attempt(player, () => manage(player, words));
  else openByCommand(player);
});

Core.when(RESOURCE, ["db", "world"], setUp);
