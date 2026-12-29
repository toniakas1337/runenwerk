// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const PREVIEW_TEXTS = "../locales/de.json";
const PREVIEW_KIT_TEXTS = "../../rw-core/locales/de.json";
const PREVIEW_VARIANT = window.location.hash.slice(1) || "home";
const PREVIEW_ANSWER_MS = 60;
const PREVIEW_DAY = "Samstag, 2. Januar um 18:30";
const PREVIEW_PEOPLE = ["Edmund Pellham", "Ada Finch", "Bartholomäus Featherstonehaugh", "Wilhelmina Persephone von Quillfeather-Stonebridge", "Hugo Crowhurst"];
const PREVIEW_TITLES = ["Kammer über dem Wirtshaus", "Dachstube am Marktplatz", "Zimmer 3 im alten Gasthof", "Wohnung über der Schreibwarenhandlung", "Haus am Mühlbach", "Kellerstube"];
const PREVIEW_GOODS = [["Wiggenweld-Trank", 12], ["Diptam", 34], ["Schal in Hausfarben", 1], ["Notizbuch mit abgewetztem Ledereinband", 2], ["Kürbispastete", 8], ["Mondstein", 5], ["Florfliegen", 60], ["Belegtes Brot", 3], ["Blutegelsaft", 9], ["Alraune", 2], ["Pergamentrolle", 14], ["Federkiel", 1], ["Dünger", 7], ["Wolfsfell", 4]];
const PREVIEW_TERMS = { days: 7, graceDays: 7 };

let previewView = null;

function previewGoods(from, to) {
  return PREVIEW_GOODS.slice(from, to).map(([name, amount], index) => ({ id: from + index + 1, name, amount }));
}

function previewLodging(id, patch = {}) {
  const isFlat = id % 2 === 0;
  return { id, title: PREVIEW_TITLES[(id - 1) % PREVIEW_TITLES.length], kind: isFlat ? "Wohnung" : "Zimmer", rent: isFlat ? 25 : 10, pieces: isFlat ? 400 : 150, keys: isFlat ? 6 : 3, area: "Overland", ...patch };
}

function previewRented(id, patch = {}) {
  return { ...previewLodging(id), state: "paid", until: PREVIEW_DAY, isLeaving: false, isTenant: true, tenant: "Mina Hart", canChest: true, canPay: true, holders: [], guests: [], ...patch };
}

function previewHome(patch = {}) {
  return {
    mode: "home",
    lodgings: [],
    people: PREVIEW_PEOPLE.map((name, index) => ({ id: index + 2, name })),
    metres: 3,
    free: Array.from({ length: 14 }, (_, index) => previewLodging(index + 3, { metres: index < 9 ? 40 + index * index * 37 : null })),
    stored: [],
    canFetch: false,
    way: 0,
    balance: 148,
    cash: 32,
    terms: PREVIEW_TERMS,
    ...patch,
  };
}

function previewHolders(amount) {
  return PREVIEW_PEOPLE.slice(0, amount).map((name, index) => ({ id: index + 2, name, canChest: index === 1 }));
}

function previewStaff(amount, patch = {}) {
  const states = ["paid", "arrears", "leaving"];
  const lodgings = Array.from({ length: amount }, (_, index) => ({
    ...previewLodging(index + 1),
    room: ["Kleine Stube", "Große Wohnung mit Kamin"][index % 2],
    tenancy: index % 4 === 3 ? null : { state: states[index % 3], rent: 10, until: PREVIEW_DAY, isLeaving: index % 3 === 2, tenant: PREVIEW_PEOPLE[index % 5], holders: index % 3 },
  }));
  const rooms = amount ? [["Kleine Stube", true, 12], ["Große Wohnung mit Kamin", true, 11], ["Dachkammer", false, 0]].map(([title, hasChest, uses], index) => ({ id: index + 1, title, area: "Overland", hasChest, uses })) : [];
  return {
    mode: "staff",
    canManage: true,
    canInspect: true,
    lodgings,
    rooms,
    kinds: [{ id: "room", rent: 10, pieces: 150, keys: 3, name: "Zimmer" }, { id: "flat", rent: 25, pieces: 400, keys: 6, name: "Wohnung" }],
    maxRent: 1000,
    inspection: null,
    ...patch,
  };
}

function previewInspection(id) {
  const { title, tenancy } = previewView.lodgings.find((lodging) => lodging.id === id);
  const lines = ["Edmund Pellham kontrolliert fürs Team: Meldung wegen gestohlener Tränke", "Ada Finch nimmt aus der Truhe: 3 × Wiggenweld-Trank", "Mina Hart gibt Ada Finch einen Schlüssel", "Mina Hart legt in die Truhe: 12 × Wiggenweld-Trank", "Mina Hart zieht ein, Miete 10 Galleonen"];
  return { id, title, tenant: tenancy?.tenant ?? "", holders: PREVIEW_PEOPLE.slice(1, 4), inside: [], goods: previewGoods(0, 14), log: Array.from({ length: 30 }, (_, index) => ({ at: `26.12., ${String(18 - (index % 12)).padStart(2, "0")}:04`, text: lines[index % lines.length] })) };
}

const PREVIEWS = {
  home: () => previewHome({ lodgings: [previewRented(1, { holders: previewHolders(2) }), previewRented(4, { isTenant: false, tenant: PREVIEW_PEOPLE[3], canChest: false })] }),
  full: () => previewHome({ lodgings: [previewRented(4, { holders: previewHolders(5), guests: ["Hugo Crowhurst", "Livia Marsh"] })], stored: previewGoods(0, 3), way: 4 }),
  late: () => previewHome({ lodgings: [previewRented(1, { state: "arrears" })], balance: 3, cash: 0 }),
  leaving: () => previewHome({ lodgings: [previewRented(1, { state: "leaving", isLeaving: true, canPay: false })], people: [] }),
  key: () => previewHome({ lodgings: [previewRented(4, { isTenant: false, tenant: PREVIEW_PEOPLE[3], canChest: false })] }),
  free: () => previewHome(),
  none: () => previewHome({ free: [] }),
  stored: () => previewHome({ stored: previewGoods(0, 14), canFetch: true }),
  away: () => previewHome({ stored: previewGoods(0, 4) }),
  offer: () => ({ mode: "offer", ...previewLodging(1), balance: 148, cash: 32, obstacle: "", terms: PREVIEW_TERMS, takesPouch: true }),
  poor: () => ({ mode: "offer", ...previewLodging(4), balance: 4, cash: 2, obstacle: "", terms: PREVIEW_TERMS, takesPouch: true }),
  second: () => ({ mode: "offer", ...previewLodging(4), balance: 480, cash: 2, obstacle: "Du hast schon eine Unterkunft. Kündige sie zuerst, dann kannst du hier einziehen.", terms: PREVIEW_TERMS, takesPouch: true }),
  chest: () => ({ mode: "chest", title: PREVIEW_TITLES[0], goods: previewGoods(0, 14), bag: previewGoods(3, 9).map(({ id, ...row }) => ({ item: `item${id}`, ...row })), used: 162, max: 400 }),
  bare: () => ({ mode: "chest", title: PREVIEW_TITLES[0], goods: [], bag: [], used: 0, max: 150 }),
  staff: () => previewStaff(23),
  newstaff: () => previewStaff(0),
  inspector: () => previewStaff(6, { canManage: false, rooms: [] }),
};

function sendPreview(name, detail) {
  window.dispatchEvent(new CustomEvent(`rw-housing:${name}`, { detail }));
}

function previewMine(id, patch) {
  return { view: { ...previewView, lodgings: previewView.lodgings.map((row) => (row.id === id ? { ...row, ...patch(row) } : row)) } };
}

function previewLess(rows, isRow, amount) {
  return rows.map((row) => (isRow(row) ? { ...row, amount: row.amount - amount } : row)).filter((row) => row.amount > 0);
}

const PREVIEW_ANSWERS = {
  look: () => ({}),
  pay: ({ id }) => ({ ...previewMine(id, () => ({ state: "paid" })), text: "Bezahlt." }),
  notice: ({ id, isLeaving }) => ({ ...previewMine(id, () => ({ isLeaving, state: isLeaving ? "leaving" : "paid", canPay: !isLeaving })), text: isLeaving ? "Gekündigt." : "Du bleibst." }),
  giveKey: ({ id, to }) => {
    const { name } = previewView.people.find((person) => person.id === to);
    return { ...previewMine(id, ({ holders }) => ({ holders: [...holders, { id: to, name, canChest: false }] })), text: `${name} hat jetzt einen Schlüssel.` };
  },
  takeKey: ({ id, from }) => ({ ...previewMine(id, ({ holders }) => ({ holders: holders.filter((holder) => holder.id !== from) })), text: "Schlüssel zurückgenommen." }),
  returnKey: ({ id }) => ({ view: { ...previewView, lodgings: previewView.lodgings.filter((row) => row.id !== id) }, text: "Schlüssel zurückgegeben." }),
  allowChest: ({ id, to, isAllowed }) => ({ ...previewMine(id, ({ holders }) => ({ holders: holders.map((holder) => (holder.id === to ? { ...holder, canChest: isAllowed } : holder)) })), text: "Geändert." }),
  turnOut: ({ id }) => ({ ...previewMine(id, () => ({ guests: [] })), text: "Deine Gäste stehen wieder vor der Tür." }),
  way: ({ id }) => ({ view: { ...previewView, way: previewView.way === id ? 0 : id }, text: "Karte geändert." }),
  fetch: ({ id, amount }) => ({ view: { ...previewView, stored: previewLess(previewView.stored, (row) => row.id === id, amount) }, text: "Abgeholt." }),
  rent: () => ({ view: previewHome({ lodgings: [previewRented(1)] }), text: `„${PREVIEW_TITLES[0]}“ gehört jetzt dir.` }),
  put: ({ item, amount }) => ({ view: { ...previewView, bag: previewLess(previewView.bag, (row) => row.item === item, amount), used: previewView.used + amount }, text: "In die Truhe gelegt." }),
  take: ({ id, amount }) => ({ view: { ...previewView, goods: previewLess(previewView.goods, (row) => row.id === id, amount), used: previewView.used - amount }, text: "Herausgenommen." }),
  createRoom: ({ title }) => ({ view: { ...previewView, rooms: [...previewView.rooms, { id: 9, title, area: "Overland", hasChest: false, uses: 0 }] }, text: `„${title}“ ist angelegt.` }),
  placeChest: ({ id }) => ({ view: { ...previewView, rooms: previewView.rooms.map((room) => (room.id === id ? { ...room, hasChest: true } : room)) }, text: "Die Truhe steht jetzt hier." }),
  removeRoom: ({ id }) => ({ view: { ...previewView, rooms: previewView.rooms.filter((room) => room.id !== id) }, text: "Entfernt." }),
  create: ({ title, rent }) => ({ view: { ...previewView, lodgings: [...previewView.lodgings, { ...previewLodging(99), title, rent, room: "Kleine Stube", tenancy: null }] }, text: `„${title}“ kann jetzt gemietet werden.` }),
  end: ({ id }) => ({ ...previewMine(id, () => ({ tenancy: null })), text: "Der Mietvertrag ist beendet." }),
  remove: ({ id }) => ({ view: { ...previewView, lodgings: previewView.lodgings.filter((row) => row.id !== id) }, text: "Entfernt." }),
  inspect: ({ id }) => ({ view: { ...previewView, inspection: previewInspection(id) }, text: "Die Kontrolle steht jetzt im Verlauf." }),
  closeInspection: () => ({ view: { ...previewView, inspection: null } }),
};

function playPreview(data) {
  const answer = PREVIEW_ANSWERS[data.action]?.(data) ?? { text: "Geändert." };
  previewView = answer.view ?? previewView;
  window.setTimeout(() => {
    sendPreview("state", { ...answer, view: previewView });
    sendPreview("settled", {});
  }, PREVIEW_ANSWER_MS);
}

function startPreview() {
  document.body.classList.add("preview");
  previewView = PREVIEWS[PREVIEW_VARIANT]();
  sendPreview("open", { locale: textCode, texts: textTable, view: previewView });
}

async function loadPreview() {
  await loadPreviewTexts(PREVIEW_KIT_TEXTS);
  const kit = textTable;
  await loadPreviewTexts(PREVIEW_TEXTS);
  setTexts(textCode, { ...kit, ...textTable });
  startPreview();
}

if (!inGame) loadPreview();
