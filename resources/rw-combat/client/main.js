// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const RESOURCE = "rw-combat";
const PAGE = "fw://resources/rw-combat/page/index.html";
const CONDITION = "rw-combat:condition";
const HELP = "rw-combat:help";
const REQUEST = "rw-combat:request";
const TIMED = ["remaining", "helpRemaining"];
const OFF = { kind: "off" };

let view = -1;
let isReady = false;
let cards = { [CONDITION]: null, [HELP]: null };
let bound = "";

function elapse(card) {
  const passed = Date.now() - card.since;
  const remainders = TIMED.filter((field) => Number(card.data[field]) > 0).map((field) => [field, Math.max(0, card.data[field] - passed)]);
  return { ...card.data, ...Object.fromEntries(remainders), key: card.key };
}

function push(name) {
  if (!isReady) return;
  Web.emit(view, name, cards[name] ? elapse(cards[name]) : OFF);
}

function request() {
  Events.emitServer(REQUEST, JSON.stringify({ action: "revive" }));
}

function releaseKey() {
  if (!bound) return;
  Key.unbind(bound);
  Game.setKeySwallowed(bound, false);
  bound = "";
}

function bind(key) {
  releaseKey();
  if (typeof key !== "string" || !key) return "";
  try {
    Key.bind(key, request);
  } catch (_) {
    return "";
  }
  Game.setKeySwallowed(key, true);
  bound = key;
  return Key.getLabel(key);
}

function readKey(name, data) {
  if (name !== HELP) return "";
  return data.kind === "near" && !data.reason ? bind(data.key) : bind("");
}

function take(name, data) {
  const isOff = !data || data.kind === "off";
  const key = readKey(name, isOff ? OFF : data);
  cards = { ...cards, [name]: isOff ? null : { data, key, since: Date.now() } };
  push(name);
  if (cards[CONDITION] || cards[HELP]) Web.showView(view);
  else Web.hideView(view);
}

function cleanUp() {
  releaseKey();
  cards = { [CONDITION]: null, [HELP]: null };
  if (view >= 0) Web.hideView(view);
}

view = Web.createView(PAGE, { visible: false });
Web.on(view, "ready", () => {
  isReady = true;
  push(CONDITION);
  push(HELP);
});

Events.on(CONDITION, (data) => take(CONDITION, data));
Events.on(HELP, (data) => take(HELP, data));
Events.on("resourceStop", (name) => {
  if (!name || name === RESOURCE) cleanUp();
});
