// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const PREVIEW_TEXTS = "../locales/de.json";
const PREVIEW_REPLY_MS = 260;
const PREVIEW_PAUSE_MS = 900;
const PREVIEW_FED = 70;
const PREVIEW_LOW = 20;
const PREVIEW_SNACK = 60;
const PREVIEW_MENU = [
  { id: "apple", kind: "food", hunger: 12, thirst: 4, price: 1 },
  { id: "sandwich", kind: "food", hunger: 30, thirst: 0, price: 1 },
  { id: "pumpkin_pasty", kind: "food", hunger: 35, thirst: 0, price: 1 },
  { id: "treacle_tart", kind: "food", hunger: 22, thirst: 0, price: 1 },
  { id: "meat_pie", kind: "food", hunger: 55, thirst: 0, price: 2 },
  { id: "water", kind: "drink", hunger: 0, thirst: 35, price: 0 },
  { id: "tea", kind: "drink", hunger: 0, thirst: 40, price: 1 },
  { id: "pumpkin_juice", kind: "drink", hunger: 5, thirst: 45, price: 1 },
  { id: "butterbeer", kind: "drink", hunger: 8, thirst: 50, price: 2 },
];
const PREVIEW_CARRIED = { apple: 3, pumpkin_pasty: 1, butterbeer: 2 };
const PREVIEW_TABLES = [
  { name: "hall-1", kind: "hall", area: "Overland" },
  { name: "hall-2", kind: "hall", area: "Overland" },
  { name: "three-broomsticks", kind: "inn", area: "Overland" },
];
const PREVIEW_STATES = {
  "": { hunger: 46, thirst: 31, cash: 43, carried: PREVIEW_CARRIED, place: "inn" },
  "#hall": { hunger: 34, thirst: 52, cash: 43, carried: PREVIEW_CARRIED, place: "hall" },
  "#feast": { hunger: 34, thirst: 52, cash: 7, carried: {}, place: "hall", isMeal: true },
  "#none": { hunger: 88, thirst: 91, cash: 1, carried: PREVIEW_CARRIED, place: "", bonusMinutes: 87 },
  "#low": { hunger: 12, thirst: 9, cash: 0, carried: {}, place: "" },
  "#staff": { hunger: 64, thirst: 70, cash: 250, carried: PREVIEW_CARRIED, place: "", tables: PREVIEW_TABLES },
};

let previewState = null;

function fire(name, data, wait = PREVIEW_REPLY_MS) {
  window.setTimeout(() => window.dispatchEvent(new CustomEvent(name, { detail: data })), wait);
}

function loadAllTexts(url) {
  return loadPreviewTexts(url)
    .then(() => fetch(url))
    .then((answer) => answer.json())
    .then((tree) => setTexts(textCode, { ...Object.fromEntries(flattenTexts(tree)), ...textTable }));
}

function namePreviewItem(item) {
  return { ...item, name: t(`items.${item.id}.name`), text: t(`items.${item.id}.text`) };
}

function readPreviewState(base) {
  if (base.hunger < PREVIEW_LOW || base.thirst < PREVIEW_LOW) return "low";
  const isFull = base.hunger >= PREVIEW_FED && base.thirst >= PREVIEW_FED;
  return isFull || base.bonusMinutes > 0 ? "fed" : "normal";
}

function describePreviewTable(base) {
  if (base.place === "hall") return { kind: "hall", isMeal: base.isMeal === true, snackUpTo: PREVIEW_SNACK };
  if (base.place !== "inn") return null;
  return { kind: "inn", offers: PREVIEW_MENU.map((item) => ({ ...namePreviewItem(item), canPack: item.price > 0 })) };
}

function describePreview(base) {
  const carried = PREVIEW_MENU.filter((item) => base.carried[item.id] > 0);
  const running = base.isMeal ? { name: t("meals.dinner"), time: "19:45" } : null;
  return {
    hunger: base.hunger,
    thirst: base.thirst,
    state: readPreviewState(base),
    hungry: base.hunger < PREVIEW_LOW,
    thirsty: base.thirst < PREVIEW_LOW,
    fedFrom: PREVIEW_FED,
    bonusMinutes: base.bonusMinutes || 0,
    provisions: carried.map((item) => ({ ...namePreviewItem(item), count: base.carried[item.id] })),
    cash: base.cash,
    table: describePreviewTable(base),
    meals: { running, next: { name: t("meals.supper"), time: "22:30" } },
    staff: base.tables ? { tables: base.tables } : null,
  };
}

function openPreview(wait) {
  fire("rw-needs:open", { ...describePreview(previewState), locale: textCode, texts: textTable }, wait);
}

function settlePreview(change, message) {
  previewState = { ...previewState, ...change };
  fire("rw-needs:state", { ...describePreview(previewState), message });
}

function nourishPreview(item) {
  return { hunger: Math.min(100, previewState.hunger + item.hunger), thirst: Math.min(100, previewState.thirst + item.thirst) };
}

function eatPreview({ item }) {
  const fare = PREVIEW_MENU.find((entry) => entry.id === item);
  const carried = { ...previewState.carried, [item]: previewState.carried[item] - 1 };
  settlePreview({ ...nourishPreview(fare), carried }, t("window.ate", { item: t(`items.${item}.name`) }));
}

function orderPreview({ item, pack }) {
  const fare = PREVIEW_MENU.find((entry) => entry.id === item);
  const name = t(`items.${item}.name`);
  if (fare.price > previewState.cash) {
    fire("rw-needs:error", { message: t("window.noCash") });
    return;
  }
  const cash = previewState.cash - fare.price;
  if (!pack) {
    settlePreview({ ...nourishPreview(fare), cash }, t("window.ate", { item: name }));
    return;
  }
  const carried = { ...previewState.carried, [item]: (previewState.carried[item] || 0) + 1 };
  settlePreview({ cash, carried }, t("window.packed", { item: name }));
}

function helpPreview() {
  if (previewState.isMeal) {
    settlePreview({ hunger: 100, thirst: 100, bonusMinutes: 120 }, t("window.feast"));
    return;
  }
  const hunger = Math.max(previewState.hunger, PREVIEW_SNACK);
  const thirst = Math.max(previewState.thirst, PREVIEW_SNACK);
  const isNew = hunger !== previewState.hunger || thirst !== previewState.thirst;
  settlePreview({ hunger, thirst }, t(isNew ? "window.snack" : "window.snackDone"));
}

function setPreviewTable({ kind }) {
  const name = `${kind}-${previewState.tables.length + 1}`;
  settlePreview({ tables: [...previewState.tables, { name, kind, area: "Overland" }] }, t("staff.saved", { name }));
}

function removePreviewTable({ name }) {
  settlePreview({ tables: previewState.tables.filter((table) => table.name !== name) }, t("staff.removed", { name }));
}

const PREVIEW_ACTIONS = {
  eat: eatPreview,
  order: orderPreview,
  help: helpPreview,
  "table-set": setPreviewTable,
  "table-remove": removePreviewTable,
};

function playPreview(name, data) {
  if (name === "close") openPreview(PREVIEW_PAUSE_MS);
  else PREVIEW_ACTIONS[data.action](data);
}

function beginPreview() {
  previewState = PREVIEW_STATES[location.hash] || PREVIEW_STATES[""];
  openPreview(0);
}

if (!inGame) loadAllTexts(PREVIEW_TEXTS).then(beginPreview);
