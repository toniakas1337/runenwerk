// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const PREVIEW_TEXTS = "../locales/de.json";
const PREVIEW_KIT_TEXTS = "../../rw-core/locales/de.json";
const PREVIEW_VARIANT = window.location.hash.slice(1) || "floo";
const PREVIEW_TITLES = ["Die Drei Besen", "Große Halle", "Bibliothek", "Eberkopf", "Krankenflügel", "Gewächshäuser der Kräuterkunde", "Unterfeldcroft", "Astronomieturm", "Kerker", "Hogsmeade, Bahnhof", "Nordturm", "Bootshaus", "Haus der Familie Featherstone", "Feldcroft", "Irondale", "Aranshire", "Eulerei", "Verwandlungsklasse", "Innenhof", "Marunweem"];

let previewView = null;

function previewPlaces(amount, price, seconds) {
  return PREVIEW_TITLES.slice(1, amount + 1).map((title, index) => ({
    id: index + 2,
    title,
    metres: 80 + index * index * 47,
    bearing: ((index * 77 + 20) % 360) - 180,
    price,
    ...(seconds ? { seconds: seconds + index * 15 } : {}),
  }));
}

function previewNetwork(mode, amount, unknown, cash) {
  const isFloo = mode === "floo";
  return { mode, title: isFloo ? PREVIEW_TITLES[0] : "Schlosstor", places: previewPlaces(amount, isFloo ? 3 : 1, isFloo ? 0 : 45), unknown, cash, balance: cash ? 120 : 0 };
}

function previewStaff(amount) {
  const places = PREVIEW_TITLES.slice(0, amount).map((title, index) => ({
    id: index + 1,
    kind: index % 3 === 1 ? "stop" : "fireplace",
    title,
    isKnown: index === 0,
    metres: 12 + index * 210,
    lines: index === 1 ? [{ id: 1, to: 5, price: 1, seconds: 60 }] : [],
  }));
  return { mode: "staff", places, flooPrice: 3, line: { price: 1, seconds: 60, minSeconds: 10, maxPrice: 50, maxSeconds: 300 }, isMapTravelOpen: true };
}

const PREVIEWS = {
  floo: () => previewNetwork("floo", 9, 3, 25),
  many: () => previewNetwork("floo", 19, 1, 2),
  first: () => previewNetwork("floo", 0, 6, 25),
  stop: () => previewNetwork("stop", 4, 0, 25),
  onestop: () => previewNetwork("stop", 1, 0, 0),
  staff: () => previewStaff(12),
  newstaff: () => previewStaff(0),
  flooride: () => previewNetwork("floo", 9, 3, 25),
  carriageride: () => previewNetwork("stop", 4, 0, 25),
};
const PREVIEW_RIDES = {
  flooride: { kind: "floo", from: PREVIEW_TITLES[0], to: PREVIEW_TITLES[12], durationMs: 3000 },
  carriageride: { kind: "carriage", from: "Schlosstor", to: "Hogsmeade, Bahnhof", durationMs: 60000 },
};

function sendPreview(name, detail) {
  window.dispatchEvent(new CustomEvent(`rw-travel:${name}`, { detail }));
}

function playPreview(data) {
  const place = previewView.places.find(({ id }) => id === data.to);
  window.setTimeout(() => {
    if (data.action === "go") sendPreview("depart", { kind: previewView.mode === "floo" ? "floo" : "carriage", from: previewView.title, to: place.title, durationMs: (place.seconds ?? 3) * 1000 });
    else sendPreview("state", { view: previewView, text: t("staff.save") });
    sendPreview("settled", {});
  }, 60);
}

async function loadPreview() {
  await loadPreviewTexts(PREVIEW_KIT_TEXTS);
  const kit = textTable;
  await loadPreviewTexts(PREVIEW_TEXTS);
  document.body.style.background = "linear-gradient(160deg, #5d6a5f, #2f3a36 55%, #74644f)";
  previewView = PREVIEWS[PREVIEW_VARIANT]();
  sendPreview("open", { locale: textCode, texts: { ...kit, ...textTable }, view: previewView });
  if (PREVIEW_RIDES[PREVIEW_VARIANT]) sendPreview("depart", PREVIEW_RIDES[PREVIEW_VARIANT]);
}

if (!inGame) loadPreview();
