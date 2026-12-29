// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const PREVIEW_TEXTS = "../locales/de.json";
const PREVIEW_KIT_TEXTS = "../../rw-core/locales/de.json";
const PREVIEW_VARIANT = window.location.hash.slice(1) || "home";
const PREVIEW_NAME = { min: 2, max: 16, renameDays: 14 };
const PREVIEW_PRICES = { owl: 30, cat: 20, toad: 8, rat: 8, puffskein: 25 };
const PREVIEW_ANSWER_MS = 60;
const PREVIEW_PEOPLE = ["Edmund Pellham", "Ada Finch", "Bartholomäus Featherstonehaugh", "Wilhelmina Persephone von Quillfeather-Stonebridge", "Hugo Crowhurst"];
const PREVIEW_ANIMALS = [["Archimedes", "Eule"], ["Mimi", "Katze"], ["Sir Knuddelbauch", "Knuddelmuff"], ["Nepomuk", "Kröte"], ["Krümel", "Ratte"], ["Lady O'Whiskers", "Katze"]];
const PREVIEW_FOOD = [["pet_treat", "Tierleckerli", 6], ["meat_pie", "Fleischpastete", 2], ["sandwich", "Belegtes Brot", 1], ["pumpkin_pasty", "Kürbispastete", 3], ["apple", "Apfel", 12]];
const PREVIEW_SHOPS = ["Federkiel und Kralle in Hogsmeade", "Tierhandlung am Brunnen", "Der flinke Knuddelmuff"];

let previewTexts = {};
let previewView = null;

function previewPet(kind, patch = {}) {
  return { kind, kindName: previewTexts.kinds[kind].name, name: "Mathilda", isOut: true, state: "shoulder", mood: "content", satiety: 78, place: "shoulder", places: ["shoulder"], renameIn: 0, ...patch };
}

function previewHome(pet, isFull = false) {
  return {
    mode: "home",
    pet,
    metres: 3,
    name: PREVIEW_NAME,
    food: isFull && pet ? PREVIEW_FOOD.map(([item, name, amount]) => ({ item, name, amount })) : [],
    people: isFull && pet ? PREVIEW_PEOPLE.map((name, index) => ({ id: index + 2, name })) : [],
    animals: isFull ? PREVIEW_ANIMALS.map(([name, kind], index) => ({ name, kind, owner: PREVIEW_PEOPLE[index % PREVIEW_PEOPLE.length] })) : [],
  };
}

function previewShop(cash, pet, repeats = 1) {
  const kinds = Array.from({ length: repeats }, (_, round) => Object.entries(PREVIEW_PRICES).map(([kind, price]) => {
    const { name, text } = previewTexts.kinds[kind];
    return { id: round ? `${kind}${round}` : kind, name, text, price, looks: ["a", "b", "c", "d"] };
  })).flat();
  return { mode: "shop", title: PREVIEW_SHOPS[0], cash, pet, kinds, treat: { name: "Tierleckerli", price: 1, max: 10 }, name: PREVIEW_NAME };
}

function previewStaff(amount, rights = {}) {
  const animals = Array.from({ length: amount }, (_, index) => {
    const [name, kind] = PREVIEW_ANIMALS[index % PREVIEW_ANIMALS.length];
    return { id: index + 1, name, kind, owner: PREVIEW_PEOPLE[index % PREVIEW_PEOPLE.length] };
  });
  const shops = Array.from({ length: Math.min(amount, 10) }, (_, index) => ({ id: index + 1, title: PREVIEW_SHOPS[index % PREVIEW_SHOPS.length], area: "Hogsmeade" }));
  return { mode: "staff", canShops: true, canNames: true, shops, animals, search: "", name: PREVIEW_NAME, ...rights };
}

const PREVIEWS = {
  home: () => previewHome(previewPet("cat", { name: "Sir Knuddelbauch", state: "follow", place: "follow", places: ["follow", "shoulder"] }), true),
  alone: () => previewHome(previewPet("owl", { renameIn: 9 })),
  hungry: () => previewHome(previewPet("toad", { mood: "hungry", satiety: 14 }), true),
  starving: () => previewHome(previewPet("rat", { mood: "starving", satiety: 0, state: "starving" })),
  post: () => previewHome(previewPet("owl", { state: "post", renameIn: 1 }), true),
  away: () => previewHome(previewPet("puffskein", { state: "home", isOut: false, places: ["shoulder", "follow"] }), true),
  none: () => previewHome(null, true),
  lonely: () => previewHome(null),
  shop: () => previewShop(64, null),
  poor: () => previewShop(5, null),
  own: () => previewShop(64, { ...previewPet("cat"), refund: 10 }),
  crowded: () => previewShop(1200, { ...previewPet("puffskein", { name: "Sir Knuddelbauch" }), refund: 12 }, 4),
  empty: () => ({ ...previewShop(64, null), kinds: [] }),
  staff: () => previewStaff(40),
  newstaff: () => previewStaff(0),
  names: () => previewStaff(40, { canShops: false, shops: [] }),
  stalls: () => previewStaff(4, { canNames: false, animals: [] }),
};

function sendPreview(name, detail) {
  window.dispatchEvent(new CustomEvent(`rw-pets:${name}`, { detail }));
}

function previewText(key, values = {}) {
  const text = key.split(".").reduce((part, step) => part[step], previewTexts);
  return Object.entries(values).reduce((filled, [name, value]) => filled.replace(`{${name}}`, value), text);
}

function previewWith(patch) {
  return { ...previewView, pet: { ...previewView.pet, ...patch } };
}

const PREVIEW_ANSWERS = {
  try: () => ({}),
  place: ({ place }) => ({ view: previewWith({ place, state: place }) }),
  call: () => ({ view: previewWith({ isOut: true, state: previewView.pet.place }) }),
  dismiss: () => ({ view: previewWith({ isOut: false, state: "home" }) }),
  wait: () => ({ view: previewWith({ state: previewView.pet.state === "waiting" ? "follow" : "waiting" }) }),
  introduce: () => ({ text: previewText("introduce.done", { name: previewView.pet.name }) }),
  give: ({ to }) => ({ text: previewText("gift.asked", { taker: PREVIEW_PEOPLE[to - 2] }) }),
  feed: ({ item }) => {
    if (previewView.pet.satiety > 95) return { error: previewText("care.full", { name: previewView.pet.name }) };
    const food = previewView.food.map((entry) => (entry.item === item ? { ...entry, amount: entry.amount - 1 } : entry)).filter(({ amount }) => amount > 0);
    const satiety = Math.min(100, previewView.pet.satiety + 25);
    return { view: { ...previewWith({ satiety, mood: "content" }), food }, text: previewText("care.fed", { name: previewView.pet.name }) };
  },
  rename: ({ id, name }) => {
    if (name === "Blocked") return { error: previewText("name.blocked") };
    const animals = previewView.animals.map((animal) => (animal.id === id ? { ...animal, name } : animal));
    const view = previewView.mode === "staff" ? { ...previewView, animals } : previewWith({ name, renameIn: PREVIEW_NAME.renameDays });
    return { view, text: previewText("name.changed", { name }) };
  },
  buy: ({ kind, name, price }) => ({ view: { ...previewView, cash: previewView.cash - price, pet: { ...previewPet(kind, { name }), refund: Math.floor(price / 2) } }, text: previewText("shop.bought", { name }) }),
  treats: ({ amount }) => ({ view: { ...previewView, cash: previewView.cash - amount * previewView.treat.price }, text: previewText(amount === 1 ? "shop.treats.one" : "shop.treats.other", { count: amount }) }),
  handBack: () => ({ view: { ...previewView, cash: previewView.cash + previewView.pet.refund, pet: null }, text: previewText("shop.handedBack", { name: previewView.pet.name }) }),
  createShop: ({ title }) => ({ view: { ...previewView, shops: [...previewView.shops, { id: Date.now(), title, area: "Hogsmeade" }] }, text: previewText("shops.saved", { title }) }),
  removeShop: ({ id }) => ({ view: { ...previewView, shops: previewView.shops.filter((shop) => shop.id !== id) }, text: previewText("shops.removed", { title: previewView.shops.find((shop) => shop.id === id).title }) }),
  search: ({ text }) => {
    const wanted = text.toLowerCase();
    return { view: { ...PREVIEWS[PREVIEW_VARIANT](), search: text, animals: PREVIEWS[PREVIEW_VARIANT]().animals.filter(({ name, owner }) => `${name} ${owner}`.toLowerCase().includes(wanted)) } };
  },
};

function playPreview(data) {
  const answer = PREVIEW_ANSWERS[data.action](data);
  previewView = answer.view ?? previewView;
  window.setTimeout(() => {
    if (data.action !== "try") sendPreview("state", { ...answer, view: previewView });
    sendPreview("settled", {});
  }, PREVIEW_ANSWER_MS);
}

function startPreview() {
  document.body.classList.add("preview");
  previewView = PREVIEWS[PREVIEW_VARIANT]();
  sendPreview("open", { locale: textCode, texts: textTable, view: previewView });
}

async function loadPreview() {
  previewTexts = await (await fetch(PREVIEW_TEXTS)).json();
  await loadPreviewTexts(PREVIEW_KIT_TEXTS);
  const kit = textTable;
  await loadPreviewTexts(PREVIEW_TEXTS);
  setTexts(textCode, { ...kit, ...textTable });
  startPreview();
}

if (!inGame) loadPreview();
