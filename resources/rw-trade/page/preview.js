// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const PREVIEW_TEXTS = "../locales/de.json";
const PREVIEW_KIT_TEXTS = "../../rw-core/locales/de.json";
const PREVIEW_VARIANT = window.location.hash.slice(1) || "trade";
const PREVIEW_ITEMS = ["AMFillPotion", "AutoDamagePotion", "Edurus", "FelixFelicis", "WoundCleaning", "Dittany_Byproduct", "Wolf_Byproduct", "Moonstone", "Mandrake_Byproduct", "VenomousTentacula_Byproduct", "AshwinderEggs", "LeechJuice"];
const PREVIEW_LONG_NAME = "Selbstrührender Zinnkessel mit doppeltem Boden, Größe 2";
const PREVIEW_ANSWER_MS = 60;
const PREVIEW_COUNTERS = ["Kräuterstand", "Drei Besen, Theke", "Zum Kupferkessel, Ausschank", "Zaubertränke am Markt", "Eulenpost", "Honigtopf", "Schreibwaren", "Trödel am Bahnhof", "Umhänge und Schals", "Besenpflege", "Mondsteinhändler", "Futterkammer"];

let previewNames = {};
let previewView = null;

function previewPieces(from, to, amount) {
  return PREVIEW_ITEMS.slice(from, to).map((item, index) => ({ item, name: previewNames[item], amount: amount + index * 3 }));
}

function previewGoods(from, to) {
  return previewPieces(from, to, 2).map((row, index) => ({ ...row, id: index + 1, price: 4 + index * 7 }));
}

function previewTrade({ mine, theirs, isEmpty = false, isFull = false }) {
  const goods = (from, to) => (isEmpty ? [] : previewPieces(from, to, 1));
  return {
    mode: "trade",
    me: { name: "Mathilda Ackerley", goods: goods(0, isFull ? 8 : 2), coins: isEmpty ? 0 : 25, isConfirmed: mine },
    other: { name: isFull ? "Bartholomäus Featherstonehaugh" : "Edmund Pellham", goods: goods(isFull ? 2 : 5, isFull ? 10 : 7), coins: isFull ? 4999 : 0, isConfirmed: theirs },
    bag: previewPieces(0, 12, 5),
    cash: 184,
    revision: 3,
    settleMs: 0,
    maxCoins: 5000,
  };
}

function previewCounter(isFull) {
  const goods = previewGoods(0, isFull ? 12 : 4);
  return {
    title: isFull ? "Zum Kupferkessel, Ausschank" : "Kräuterstand",
    owner: "Mathilda Ackerley",
    goods: isFull ? goods.map((row, index) => (index === 4 ? { ...row, name: PREVIEW_LONG_NAME } : row)) : goods,
  };
}

function previewKeeper(goods, till) {
  return { ...previewCounter(false), mode: "keeper", goods, bag: previewPieces(0, 12, 5), till, feePercent: 0, maxPrice: 200, maxPieces: 200 };
}

function previewStaff(amount) {
  const counters = PREVIEW_COUNTERS.slice(0, amount).map((title, index) => ({ id: index + 1, title, owner: index % 3 ? "Edmund Pellham" : "Innkeeper", area: "Hogsmeade", pieces: index * 7, till: index * 113 }));
  return {
    mode: "staff",
    counters,
    near: [{ id: 1, name: "Mathilda Ackerley" }, { id: 2, name: "Edmund Pellham" }],
    jobs: ["innkeeper", "alchemist", "auror", "shopkeeper", "healer"].map((id) => ({ id, name: `${id[0].toUpperCase()}${id.slice(1)}` })),
  };
}

const PREVIEWS = {
  people: () => ({ mode: "people", metres: 3, near: [{ id: 2, name: "Edmund Pellham" }, { id: 3, name: "Bartholomäus Featherstonehaugh" }, { id: 4, name: "Ada Finch" }] }),
  alone: () => ({ mode: "people", metres: 3, near: [] }),
  waiting: () => ({ mode: "waiting", name: "Edmund Pellham" }),
  start: () => previewTrade({ mine: false, theirs: false, isEmpty: true }),
  trade: () => previewTrade({ mine: false, theirs: true }),
  mine: () => previewTrade({ mine: true, theirs: false }),
  full: () => previewTrade({ mine: true, theirs: false, isFull: true }),
  done: () => previewTrade({ mine: true, theirs: true }),
  emptybag: () => ({ ...previewTrade({ mine: false, theirs: false, isEmpty: true }), bag: [], cash: 0 }),
  shop: () => ({ ...previewCounter(false), mode: "shop", cash: 40, balance: 300 }),
  bigshop: () => ({ ...previewCounter(true), mode: "shop", cash: 2, balance: 0 }),
  emptyshop: () => ({ ...previewCounter(false), mode: "shop", goods: [], cash: 40, balance: 300 }),
  keeper: () => previewKeeper(previewGoods(0, 5).map((row, index) => (index === 2 ? { ...row, amount: 0 } : row)), 132),
  bigkeeper: () => ({ ...previewKeeper(previewCounter(true).goods, 1250), title: "Zum Kupferkessel, Ausschank", feePercent: 5, maxPieces: 400 }),
  newkeeper: () => previewKeeper([], 0),
  staff: () => previewStaff(12),
  newstaff: () => previewStaff(0),
};

function sendPreview(name, detail) {
  window.dispatchEvent(new CustomEvent(`rw-trade:${name}`, { detail }));
}

function previewPut(view, { item, amount }) {
  const { name } = view.bag.find((row) => row.item === item);
  const others = view.me.goods.filter((row) => row.item !== item);
  return previewChange(view, { goods: amount ? [...others, { item, name, amount }] : others });
}

function previewChange(view, change) {
  return { ...view, me: { ...view.me, ...change, isConfirmed: false }, other: { ...view.other, isConfirmed: false }, revision: view.revision + 1, settleMs: 1500 };
}

function previewLess(rows, isRow, amount) {
  return rows.map((row) => (isRow(row) ? { ...row, amount: row.amount - amount } : row));
}

function previewStock(view, { item, amount, price }) {
  const known = view.goods.find((row) => row.item === item);
  const ware = view.bag.find((row) => row.item === item);
  const goods = known
    ? view.goods.map((row) => (row === known ? { ...row, amount: row.amount + amount, price } : row))
    : [...view.goods, { ...ware, id: view.goods.length + 100, amount, price }];
  return { ...view, goods, bag: previewLess(view.bag, (row) => row === ware, amount).filter((row) => row.amount > 0) };
}

function previewTakeBack(view, { id, amount }) {
  if (!amount) return { ...view, goods: view.goods.filter((row) => row.id !== id) };
  return { ...view, goods: previewLess(view.goods, (row) => row.id === id, amount) };
}

function previewCreate(view, { title, owner }) {
  return { ...view, counters: [...view.counters, { id: view.counters.length + 100, title, owner, area: "Hogsmeade", pieces: 0, till: 0 }] };
}

const PREVIEW_CHANGES = {
  put: previewPut,
  coins: (view, { amount }) => previewChange(view, { coins: amount }),
  confirm: (view, { isConfirmed }) => ({ ...view, me: { ...view.me, isConfirmed }, settleMs: 0 }),
  buy: (view, { id, amount }) => ({ ...view, goods: previewLess(view.goods, (row) => row.id === id, amount).filter((row) => row.amount > 0) }),
  stock: previewStock,
  price: (view, { id, price }) => ({ ...view, goods: view.goods.map((row) => (row.id === id ? { ...row, price } : row)) }),
  takeBack: previewTakeBack,
  empty: (view) => ({ ...view, till: 0 }),
  create: previewCreate,
  assign: (view, { id, owner }) => ({ ...view, counters: view.counters.map((row) => (row.id === id ? { ...row, owner, pieces: 0, till: 0 } : row)) }),
  remove: (view, { id }) => ({ ...view, counters: view.counters.filter((row) => row.id !== id) }),
};

const PREVIEW_TURNS = {
  invite: (view, { to }) => ({ mode: "waiting", name: view.near.find(({ id }) => id === to).name }),
  withdraw: () => PREVIEWS.people(),
  look: () => PREVIEWS.people(),
};

function answerPreview(data) {
  const turn = PREVIEW_TURNS[data.action];
  previewView = (turn ?? PREVIEW_CHANGES[data.action])(previewView, data);
  if (turn) sendPreview("open", { locale: textCode, texts: textTable, view: previewView });
  else if (previewView.me?.isConfirmed && previewView.other.isConfirmed) sendPreview("done", { text: previewNames.done });
  else sendPreview("state", { view: previewView });
  sendPreview("settled", {});
}

function playPreview(data) {
  window.setTimeout(answerPreview, PREVIEW_ANSWER_MS, data);
}

function startPreview() {
  document.body.classList.add("preview");
  previewView = PREVIEWS[PREVIEW_VARIANT]();
  sendPreview("open", { locale: textCode, texts: textTable, view: previewView });
  if (PREVIEW_VARIANT === "done") window.setTimeout(() => sendPreview("done", { text: previewNames.done }), 1200);
}

async function loadPreview() {
  const { items, hand } = await (await fetch(PREVIEW_TEXTS)).json();
  previewNames = { ...items, done: hand.done };
  await loadPreviewTexts(PREVIEW_KIT_TEXTS);
  const kit = textTable;
  await loadPreviewTexts(PREVIEW_TEXTS);
  setTexts(textCode, { ...kit, ...textTable });
  startPreview();
}

if (!inGame) loadPreview();
