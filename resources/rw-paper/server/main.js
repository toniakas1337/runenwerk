// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { RESOURCE, DAY_MS, keepMs, sections } = require("./config.js");
const { Locale, Refusal, report, safe, refuse, plays, send, inform } = require("./base.js");
const Actions = require("./actions.js");
const Articles = require("./articles.js");
const Issues = require("./issues.js");
const Press = require("./press.js");
const Readers = require("./readers.js");
const Setup = require("./setup.js");
const Stands = require("./stands.js");
const Tables = require("./tables.js");
const Team = require("./team.js");
const { inTurn } = require("./turns.js");
const Views = require("./views.js");
const Windows = require("./windows.js");
const Writing = require("./writing.js");

const Characters = Core.service("characters");

const SERVICES = ["characters", "db", "notify", "world"];
const DATA_MAX = 60000;
const QUEUE = "office";
const PLACES = { write: "mine", desk: "desk", plan: "plan", office: "office", manage: "stands", texts: "texts", archive: "issues" };

const orders = Core.limiter({ amount: 20, windowMs: 8000 });
const openings = Core.limiter({ amount: 6, windowMs: 6000 });
const drafts = Core.limiter({ amount: 14, windowMs: 10000 });
const busy = new Set();
let isReady = false;

function limitKey(player) {
  return String(player.accountId || player.id);
}

function explain(err) {
  if (err instanceof Refusal) return err.message;
  report(err);
  return Locale.text("failed");
}

function readData(raw) {
  if (typeof raw === "string" && raw.length > DATA_MAX) return null;
  try {
    const data = typeof raw === "string" ? JSON.parse(raw) : raw;
    return data && typeof data === "object" ? data : null;
  } catch {
    return null;
  }
}

async function answer(player, character, extra) {
  const window = Windows.of(player);
  if (!window || !plays(player, character.id)) {
    inform(player, extra.text || extra.error, extra.error ? "error" : "success");
    return;
  }
  send(player, "state", { ...extra, view: await Views.read(player, character, window) });
}

async function act(player, character, order) {
  try {
    const result = await Actions.run({ player, character }, order);
    if (result) await answer(player, character, { action: order.action, ...result });
  } catch (err) {
    await answer(player, character, { action: order.action, error: explain(err) });
  }
}

async function serve(player, raw) {
  const order = readData(raw);
  const window = Windows.of(player);
  const character = Characters.active(player);
  if (!isReady || !window || window.characterId !== character?.id) {
    Windows.forget(player);
    send(player, "close");
    return;
  }
  if (typeof order?.action !== "string") return;
  if (busy.has(player.id) || !orders.allow(limitKey(player))) {
    send(player, "settled", { text: Locale.text("tooFast") });
    return;
  }
  busy.add(player.id);
  try {
    await inTurn(QUEUE, () => act(player, character, order));
  } catch (err) {
    Windows.close(player);
    inform(player, explain(err), "error");
  } finally {
    busy.delete(player.id);
    send(player, "settled");
  }
}

async function keepDraft(player, raw) {
  const data = readData(raw);
  const character = Characters.active(player);
  if (!isReady || !data || !character) return;
  const reply = (isSaved) => send(player, "saved", { id: data.id, seq: data.seq, isSaved });
  if (!drafts.allow(limitKey(player))) {
    reply(false);
    return;
  }
  try {
    reply(await inTurn(QUEUE, () => Writing.keep(character, data)));
  } catch (err) {
    report(err);
    reply(false);
  }
}

async function openBook(player, character, section) {
  Windows.open(player, character.id, { section });
  const view = await Views.read(player, character, Windows.of(player));
  if (plays(player, character.id)) send(player, "open", { ...Views.codes(), view });
}

async function openPaper(player, character) {
  const issue = await Actions.openIssue(character, null);
  Windows.open(player, character.id, { section: "issues", id: issue.id, reading: issue.id });
  if (plays(player, character.id)) send(player, "open", { ...Views.codes(), issue });
}

async function open(player, word) {
  if (!openings.allow(limitKey(player))) return;
  try {
    const character = Characters.active(player) ?? refuse("noCharacter");
    if (!isReady) refuse("notReady");
    const section = Object.hasOwn(PLACES, word) ? PLACES[word] : "issues";
    if (word === "stand" || (!word && (await Issues.latest()))) await openPaper(player, character);
    else await openBook(player, character, section);
  } catch (err) {
    Windows.close(player);
    inform(player, explain(err), err instanceof Refusal ? "info" : "error");
  }
}

function greet(session) {
  return isReady ? Readers.greet(session) : undefined;
}

function leave(player, character) {
  if (player) Windows.forget(player);
  return isReady ? Readers.leave(character) : undefined;
}

async function setUp() {
  await Tables.create();
  await Team.load();
  await Stands.setUp(safe((player) => open(player, "stand")));
  Setup.register({ open });
  isReady = true;
  await inTurn(QUEUE, Press.catchUp);
  await Articles.sweep(Date.now() - keepMs);
  for (const session of Characters.sessions()) greet(session)?.catch(report);
  setInterval(safe(() => Articles.sweep(Date.now() - keepMs)), DAY_MS);
  console.info(`[${RESOURCE}] ${sections.length} sections, ${Team.all().length} people in the office, ${Stands.all().length} newspaper stands`);
}

Events.onClient(`${RESOURCE}:do`, safe(serve));
Events.onClient(`${RESOURCE}:draft`, safe(keepDraft));
Events.onClient(`${RESOURCE}:close`, safe(Windows.forget));

Events.on(
  "chatCommand",
  safe((player, message, typed) => {
    if (String(typed).toLowerCase() !== "paper") return undefined;
    const words = String(message ?? "").trim().toLowerCase().split(/\s+/).filter(Boolean);
    return open(player, (words[0]?.replace(/^\//, "") === "paper" ? words[1] : words[0]) ?? "");
  }),
);

Events.on("rw:character:ready", safe(greet));
Events.on("rw:character:gone", safe(({ player, character }) => leave(player, character)));
Events.on("rw:session:gone", safe(({ player }) => leave(player, null)));
Events.on("playerDisconnected", safe((player) => leave(player, player ? Characters.active(player) : null)));

Core.when(RESOURCE, SERVICES, setUp);
