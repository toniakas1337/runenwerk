// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Bill = require("./bill.js");
const Lens = require("./lens.js");
const { pageCount, pageOf, onPage, slots, findFrame, shotOf, pick } = require("./math.js");
const Scene = require("./scene.js");
const Watch = require("./watch.js");

const RESOURCE = "rw-display";
const TICK_MS = 33;
const BUSY_MS = 8000;
const PICK_WAIT_MS = 220;
const SETTLED_MS = 400;
const RING_DROP = 13;
const WORDS_DROP = 15;
const NOTHING = { cash: null, balance: null };

const { risk } = Scene;

let out = { pass: () => {}, focus: () => {}, light: () => {} };
let models = () => ({ path: "" });
let stage = null;
let timer = null;
let pickTimer = null;

function setUp(ways) {
  out = ways.out;
  models = ways.models;
}

function find(id) {
  return stage.goods.find((good) => good.id === id) ?? null;
}

function chosenGood() {
  return find(stage.chosen);
}

function lookOf(good) {
  const { looks = [] } = good;
  return looks[(stage.looks[good.id] ?? 0) % Math.max(1, looks.length)] ?? null;
}

function wayOf({ ways = [] }) {
  return ways.find(({ id }) => id === stage.way) ?? ways[0] ?? null;
}

function amountOf(good) {
  return Bill.clampAmount(good, stage.amount);
}

function stateOf(good) {
  return Bill.billFor(good, 1, stage.money).state;
}

function modelOf(good) {
  return models(good.item, lookOf(good));
}

function describeGood(good) {
  const amount = amountOf(good);
  const bill = Bill.billFor(good, amount, stage.money);
  const { looks = [], ways = [] } = good;
  return {
    id: good.id,
    name: good.name,
    text: good.text ?? "",
    note: good.note ?? "",
    price: good.price,
    stock: Number.isFinite(good.stock) ? good.stock : null,
    amount,
    most: Bill.mostOf(good),
    ...bill,
    reason: good.reason ?? "",
    look: looks.length > 1 ? { number: ((stage.looks[good.id] ?? 0) % looks.length) + 1, count: looks.length } : null,
    ways: ways.length > 1 ? ways.map(({ id, name }) => ({ id, name, isCurrent: id === wayOf(good).id })) : [],
    field: bill.state === "ready" && good.field ? good.field : null,
    action: good.action ?? "",
    confirm: stage.asked === good.id ? good.confirm : "",
    isPayout: good.isPayout === true,
  };
}

function describe() {
  const good = chosenGood();
  return {
    title: stage.title,
    subtitle: stage.subtitle,
    money: stage.money,
    page: stage.page + 1,
    pages: pageCount(stage.goods.length, stage.frame.view),
    extras: stage.extras,
    isBusy: stage.isBusy,
    good: good ? describeGood(good) : null,
  };
}

function render() {
  if (stage) out.pass("show", describe());
}

function sendAnchor() {
  const spot = Scene.spotOf(stage.chosen);
  if (!spot) return;
  const floor = Math.min(...Scene.spots().map(({ z }) => z));
  const words = Camera.worldToScreen({ x: spot.x, y: spot.y, z: floor - WORDS_DROP * spot.size });
  const item = Camera.worldToScreen({ x: spot.x, y: spot.y, z: spot.z });
  const ring = Camera.worldToScreen({ x: spot.x, y: spot.y, z: spot.z - RING_DROP * spot.size });
  if (words && item && ring) out.pass("anchor", { x: words.x, y: words.y, itemX: item.x, itemY: item.y, ringY: ring.y });
}

function tellPick() {
  clearTimeout(pickTimer);
  if (!stage.on.onPick) return;
  pickTimer = setTimeout(() => {
    const good = stage && !stage.isBusy && chosenGood();
    if (good) risk(() => stage.on.onPick(good.id, lookOf(good)));
  }, PICK_WAIT_MS);
}

function choose(id) {
  if (id === stage.chosen) return;
  stage = { ...stage, chosen: id, amount: 1, asked: "" };
  Scene.choose(id);
  render();
  sendAnchor();
  tellPick();
}

function layPage(page, chosen) {
  const goods = onPage(stage.goods, page, stage.frame.view);
  const spots = slots(goods.length, stage.frame);
  stage = { ...stage, page, chosen: null, isHeld: false };
  Scene.lay(goods.map((good) => ({ id: good.id, model: modelOf(good), state: stateOf(good) })), spots, Date.now());
  choose(chosen ?? goods[0].id);
}

function turn(by) {
  const pages = pageCount(stage.goods.length, stage.frame.view);
  if (pages < 2 || !by) return;
  const page = (stage.page + Math.sign(by) + pages) % pages;
  const goods = onPage(stage.goods, page, stage.frame.view);
  layPage(page, goods[by > 0 ? 0 : goods.length - 1].id);
}

function step(by) {
  const goods = onPage(stage.goods, stage.page, stage.frame.view);
  const next = goods.findIndex(({ id }) => id === stage.chosen) + Math.sign(by);
  if (goods[next]) choose(goods[next].id);
  else if (pageCount(stage.goods.length, stage.frame.view) > 1) turn(by);
  else choose(goods[next < 0 ? goods.length - 1 : 0].id);
  stage = { ...stage, isHeld: true };
}

function pointed({ x, y }) {
  if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
  const ray = Camera.screenToRay(x, y);
  return ray ? pick(ray, Scene.spots()) : null;
}

function point(at) {
  const id = pointed(at);
  Scene.hover(id);
  if (id && !stage.isHeld) choose(id);
}

function press(order) {
  const id = pointed(order);
  if (!id) {
    stage = { ...stage, isHeld: false };
    return;
  }
  const isSecond = stage.isHeld && id === stage.chosen;
  choose(id);
  stage = { ...stage, isHeld: true };
  if (isSecond) buy(order);
}

function setAmount({ by, to }) {
  const good = chosenGood();
  if (!good) return;
  const amount = Bill.clampAmount(good, Number.isFinite(to) ? to : amountOf(good) + (Number(by) || 0));
  if (amount === stage.amount) return;
  stage = { ...stage, amount, asked: "" };
  render();
}

function setLook({ by }) {
  const good = chosenGood();
  if (!good?.looks || good.looks.length < 2) return;
  const count = good.looks.length;
  const look = ((stage.looks[good.id] ?? 0) + Math.sign(Number(by) || 0) + count) % count;
  stage = { ...stage, looks: { ...stage.looks, [good.id]: look }, isHeld: true };
  Scene.dress(good.id, { model: modelOf(good), state: stateOf(good) });
  render();
  tellPick();
}

function setWay({ id }) {
  const good = chosenGood();
  const { ways = [] } = good ?? {};
  if (ways.length < 2) return;
  const next = (ways.findIndex((way) => way.id === wayOf(good).id) + 1) % ways.length;
  stage = { ...stage, way: ways.some((way) => way.id === id) ? id : ways[next].id };
  render();
}

function setBusy(isBusy) {
  clearTimeout(stage.busyTimer);
  const busyTimer = isBusy ? setTimeout(() => stage && (setBusy(false), render()), BUSY_MS) : null;
  stage = { ...stage, isBusy, busyTimer };
}

function buy({ text = "" } = {}) {
  const good = chosenGood();
  if (!good || stage.isBusy) return;
  const amount = amountOf(good);
  if (Bill.billFor(good, amount, stage.money).state !== "ready") {
    out.pass("refused", { text: "" });
    return;
  }
  if (good.confirm && stage.asked !== good.id) {
    stage = { ...stage, asked: good.id };
    render();
    return;
  }
  clearTimeout(pickTimer);
  setBusy(true);
  stage = { ...stage, asked: "", bought: { id: good.id, amount } };
  render();
  stage.on.onBuy(good.id, { amount, price: good.price, look: lookOf(good), way: wayOf(good)?.id ?? null, text: String(text) });
}

function keepGhosts(goods, hasGhosts) {
  if (!hasGhosts) return goods;
  const known = new Map(goods.map((good) => [good.id, good]));
  const kept = stage.goods.map((good) => known.get(good.id) ?? { ...good, stock: 0 });
  const seen = new Set(kept.map(({ id }) => id));
  return [...kept, ...goods.filter(({ id }) => !seen.has(id))];
}

function takeGoods(fresh) {
  const goods = keepGhosts(fresh, stage.hasGhosts);
  const before = stage.goods.map(({ id }) => id).join("|");
  stage = { ...stage, goods, asked: "" };
  if (!goods.length) return false;
  if (before !== goods.map(({ id }) => id).join("|")) {
    const chosen = Math.max(0, goods.findIndex(({ id }) => id === stage.chosen));
    layPage(pageOf(chosen, stage.frame.view), goods[chosen].id);
    return true;
  }
  for (const good of onPage(goods, stage.page, stage.frame.view)) Scene.dress(good.id, { model: modelOf(good), state: stateOf(good) });
  return true;
}

function acknowledge(text) {
  const { bought } = stage;
  if (bought) Scene.burst(bought.id, Date.now());
  out.pass("bought", { text, amount: bought?.amount ?? 1 });
  stage = { ...stage, bought: null, amount: 1 };
}

function isOpen(owner) {
  return Boolean(stage) && (!owner || stage.owner === owner);
}

function change({ goods, money, text, error, extras }) {
  if (text || error) setBusy(false);
  stage = { ...stage, money: money ? { ...NOTHING, ...money } : stage.money, extras: extras ?? stage.extras };
  if (goods && !takeGoods(goods)) {
    fail("empty");
    return;
  }
  if (text) acknowledge(text);
  if (error) {
    stage = { ...stage, bought: null };
    out.pass("refused", { text: error });
  }
  render();
}

function update(owner, news) {
  if (!isOpen(owner)) return false;
  try {
    change(news);
  } catch (error) {
    console.error(`[${RESOURCE}] ${error?.stack ?? error}`);
    fail("trouble");
  }
  return true;
}

function settle(owner, { text } = {}) {
  if (!isOpen(owner)) return;
  if (stage.isBusy) setBusy(false);
  if (text) out.pass("refused", { text });
  render();
}

function begin(session, frame) {
  const { owner, title, subtitle = "", goods, money, extras = [], hasGhosts = false, onBuy, onPick, onExtra, onClose, onFail } = session;
  stage = {
    owner,
    title,
    subtitle,
    goods,
    money: { ...NOTHING, ...money },
    extras,
    hasGhosts,
    on: { onBuy, onPick, onExtra, onClose, onFail },
    frame,
    page: 0,
    chosen: null,
    isHeld: false,
    amount: 1,
    looks: {},
    way: "",
    asked: "",
    bought: null,
    isBusy: false,
    busyTimer: null,
    isSettled: false,
    startedAt: Date.now(),
  };
}

function open(session) {
  if (stage || !session.goods?.length || Watch.obstacle()) return false;
  const head = Lens.findHead();
  const frame = head && findFrame(head, Lens.facing(), session.view ?? "eye", Lens.measure);
  if (!frame) return false;
  begin(session, frame);
  try {
    LocalPlayer.clearVelocity();
    LocalPlayer.stopPlayerInput();
    if (!Lens.glideTo(shotOf(frame))) throw new Error("The camera cannot be taken");
    out.focus(true);
    Watch.begin();
    out.pass("open", {});
    layPage(0, goodToStart(session));
    const [middle] = slots(1, frame);
    Scene.dust(middle);
    out.light({ x: middle.x, y: middle.y, z: middle.z + 45 });
    timer = setInterval(tick, TICK_MS);
    return true;
  } catch (error) {
    console.error(`[${RESOURCE}] ${error?.stack ?? error}`);
    tearDown(true);
    return false;
  }
}

function goodToStart({ goods, start }) {
  const first = onPage(goods, 0, stage.frame.view);
  const wanted = first.find(({ id }) => id === start) ?? first[Math.floor((Math.min(first.length, 7) - 1) / 2)];
  return wanted.id;
}

function tearDown(isQuick) {
  clearInterval(timer);
  clearTimeout(pickTimer);
  clearTimeout(stage?.busyTimer);
  timer = null;
  stage = null;
  risk(() => Watch.end());
  risk(() => out.pass("close", {}));
  risk(() => out.focus(false));
  risk(() => LocalPlayer.restorePlayerInput());
  risk(() => Lens.giveBack(isQuick));
  risk(() => Scene.clear());
  risk(() => out.light(null));
}

function close(owner) {
  if (isOpen(owner)) tearDown(false);
}

function leave(reason) {
  if (!stage) return;
  const { onClose } = stage.on;
  tearDown(reason !== "asked");
  if (onClose) risk(() => onClose(reason));
}

function fail(reason) {
  if (!stage) return;
  const { onFail, onClose } = stage.on;
  console.warn(`[${RESOURCE}] The stage gives way to the window: ${reason}`);
  tearDown(true);
  if (onFail) risk(() => onFail(reason));
  else if (onClose) risk(() => onClose(reason));
}

function beat() {
  const now = Date.now();
  const lasted = now - stage.startedAt;
  const trouble = Watch.trouble();
  if (trouble) {
    leave(trouble);
    return;
  }
  if (!Lens.isHeld()) {
    if (lasted < Lens.GLIDE_MS + SETTLED_MS) fail("camera");
    else leave("camera");
    return;
  }
  Scene.tick(now);
  if (Scene.isBare()) {
    fail("models");
    return;
  }
  if (stage.isSettled) return;
  sendAnchor();
  if (lasted >= Lens.GLIDE_MS + SETTLED_MS && !Camera.playing) stage = { ...stage, isSettled: true };
}

function tick() {
  if (!stage) return;
  try {
    beat();
  } catch (error) {
    console.error(`[${RESOURCE}] ${error?.stack ?? error}`);
    fail("trouble");
  }
}

function extra({ id }) {
  if (!stage.extras.some((entry) => entry.id === id)) return;
  const { onExtra } = stage.on;
  tearDown(false);
  if (onExtra) risk(() => onExtra(id));
}

const ORDERS = {
  point,
  press,
  step: ({ by }) => step(Number(by) || 0),
  turn: ({ by }) => turn(Number(by) || 0),
  amount: setAmount,
  look: setLook,
  way: setWay,
  buy,
  extra,
  close: () => leave("asked"),
};

function act(order) {
  if (!stage || !order || !Object.hasOwn(ORDERS, order.action)) return;
  try {
    ORDERS[order.action](order);
  } catch (error) {
    console.error(`[${RESOURCE}] ${error?.stack ?? error}`);
    fail("trouble");
  }
}

function resend() {
  if (!stage) return;
  out.pass("open", {});
  render();
  sendAnchor();
}

function redress() {
  if (!stage) return;
  for (const good of onPage(stage.goods, stage.page, stage.frame.view)) Scene.dress(good.id, { model: modelOf(good), state: stateOf(good) });
}

module.exports = { setUp, open, update, settle, close, leave, isOpen, act, resend, redress };
