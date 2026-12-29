// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const PREVIEW_VILLAGE = "Im Dorf und im Schloss";
const PREVIEW_WRITINGS = "Was Spieler schreiben und gründen";
const PREVIEW_DESKS = [
  { key: "rw-needs/tables", group: PREVIEW_VILLAGE, name: "Tische zum Essen", about: "Alle Tische in der Großen Halle und im Gasthaus auf einer Seite." },
  { key: "rw-school/school", group: PREVIEW_VILLAGE, name: "Schule", about: "Das Schulbuch mit der Seite für das Team: Hier machst du Figuren zu Lehrkräften, setzt Schuljahre und verwaltest die Pulte." },
  { key: "rw-library/library", group: PREVIEW_VILLAGE, name: "Bibliothek", about: "Hier stellst du Regale auf, suchst die Bücher dafür aus und siehst, wer nachts an den verbotenen war." },
  { key: "rw-homework/homework", group: PREVIEW_VILLAGE, name: "Hausaufgaben", about: "Hier gibst du Aufgaben in jedem Fach auf, benotest Aufsätze und entfernst, was nicht ins Heft gehört." },
  { key: "rw-trade/counters", group: PREVIEW_VILLAGE, name: "Verkaufstresen", about: "Alle Tresen mit Besitzer und Kasse. Hier stellst du neue auf und baust alte ab." },
  { key: "rw-housing/lodgings", group: PREVIEW_VILLAGE, name: "Unterkünfte", about: "Hier legst du Innenräume und Haustüren an, änderst die Miete, siehst, wer wo wohnt, und kündigst, wenn es sein muss." },
  { key: "rw-travel/journeys", group: PREVIEW_VILLAGE, name: "Kamine und Kutschen", about: "Hier verbindest du Haltestellen, legst Preis und Fahrzeit fest und verwaltest die Kamine." },
  { key: "rw-pets/pets", group: PREVIEW_VILLAGE, name: "Tierläden und Tiernamen", about: "Hier verwaltest du die Tierläden und benennst Tiere um, deren Name nicht geht." },
  { key: "rw-pranks/pranks", group: PREVIEW_VILLAGE, name: "Streiche und Fallen", about: "Hier stehen alle Orte für Streiche und die Fallen, die gerade irgendwo ausliegen." },
  { key: "rw-paper/stands", group: PREVIEW_VILLAGE, name: "Zeitungsstände", about: "Hier stellst du Zeitungsstände auf und baust sie wieder ab." },
  { key: "rw-paper/office", group: PREVIEW_WRITINGS, name: "Redaktion der Schülerzeitung", about: "Der Schreibtisch der Redaktion: Artikel lesen, Ausgaben zusammenstellen und das Team der Zeitung verwalten." },
  { key: "rw-paper/texts", group: PREVIEW_WRITINGS, name: "Beiträge der Schülerzeitung", about: "Hier ziehst du gedruckte Artikel und Anzeigen zurück, die so nicht stehen bleiben können." },
  { key: "rw-post/reports", group: PREVIEW_WRITINGS, name: "Gemeldete Briefe", about: "Hier liest du die Briefe, die Spieler uns gemeldet haben, und schließt die Meldungen ab." },
  { key: "rw-rumors/rumors", group: PREVIEW_WRITINGS, name: "Gerüchte und Schwarze Bretter", about: "Hier prüfst du Meldungen, entfernst Gerüchte und Aushänge und verwaltest die Schwarzen Bretter." },
  { key: "rw-societies/societies", group: PREVIEW_WRITINGS, name: "Geheimbünde", about: "Hier siehst du alle Geheimbünde mit ihren Mitgliedern und kannst eingreifen, wenn einer Ärger macht." },
];
const PREVIEW_MODULES = [
  "rw-alchemy", "rw-arrival", "rw-bank", "rw-chronicle", "rw-club", "rw-combat", "rw-curfew", "rw-duel", "rw-handbook", "rw-homework", "rw-housepoints", "rw-housetasks", "rw-housing", "rw-hud",
  "rw-jobs", "rw-library", "rw-menu", "rw-needs", "rw-panel", "rw-paper", "rw-pets", "rw-post", "rw-pranks", "rw-rumors", "rw-school", "rw-societies", "rw-trade", "rw-travel",
];
const PREVIEW_CHANGED = { "rw-needs": 2, "rw-travel": 1 };
const PREVIEW_SETTINGS = [
  ["drainPerHour/hunger", 20, 14], ["drainPerHour/thirst", 26], ["tickS", 60], ["start", 80], ["floor", 5], ["fedFrom", 70], ["lowBelow", 20],
  ["damageTaken/fed", 0.9], ["damageTaken/low", 1.1], ["gestures/eat", "/Game/Pawn/Student/Abilities/ToolSets/Consume/ABL_Eat_Standing.ABL_Eat_Standing"], ["gestures/drink", ""],
  ["items/apple/kind", "food"], ["items/apple/price", 1], ["items/butterbeer/kind", "drink"], ["items/butterbeer/price", 3], ["carried/weight", 0.2], ["carried/maxStack", 10],
  ["tables/limit", 40], ["tables/reachM", 3], ["tables/mapMarker", false, true], ["castle/prefixes", ["HOG_"]], ["meal/durationMin", 45], ["meal/between", "prep"], ["meal/aNewSetting", 3],
];
const PREVIEW_KINDS_OF = { number: "number", string: "text", boolean: "switch" };
const PREVIEW_ITEMS = [
  { item: "WiggenweldPotion", name: "Wiggenweldtrank", category: "Tränke", limit: 25 },
  { item: "Dittany_Byproduct", name: "Diptam", category: "Zutaten", limit: 50 },
  { item: "apple", name: "Apfel", category: "Essen", limit: 10 },
  { item: "pumpkin_pasty", name: "Kürbispastete", category: "Essen", limit: 10 },
];
const PREVIEW_LIFE_ACTIONS = ["needs", "knock-out", "item", "chief", "year", "topic", "teaching"];
const PREVIEW_TOPICS = [
  ["lumos", "Lumos", 1], ["reparo", "Reparo", 1], ["accio", "Accio", 1], ["levioso", "Levioso", 1], ["incendio", "Incendio", 2], ["depulso", "Depulso", 2],
  ["disillusionment", "Desillusionierungszauber", 3], ["expelliarmus", "Expelliarmus", 3], ["recipe_wiggenweld", "Wiggenweldtrank", 3], ["bombarda", "Bombarda", 5],
];
const PREVIEW_SUBJECTS = [["charms", "Zauberkunst"], ["defence", "Verteidigung gegen die dunklen Künste"], ["potions", "Zaubertränke"], ["herbology", "Kräuterkunde"], ["flying", "Besenflug"]];
const PREVIEW_LIFE = {
  needs: { hunger: 62, thirst: 18 },
  chief: false,
  school: {
    year: 3,
    years: 7,
    isGraduated: false,
    topics: PREVIEW_TOPICS.map(([id, name, year]) => ({ id, name, year, isLearned: year < 3 })),
    subjects: PREVIEW_SUBJECTS.map(([id, name]) => ({ id, name, isTaught: id === "charms" })),
  },
};

function buildPreviewSetting([id, preset, value = preset]) {
  const kind = PREVIEW_KINDS_OF[typeof preset] ?? "list";
  const show = (entry) => (kind === "list" ? { items: entry } : entry);
  return { id, path: id.split("/"), kind, preset: show(preset), value: show(value), isChanged: value !== preset, isWaiting: value === true };
}

function readPreviewWords() {
  return fetch(PREVIEW_TEXTS)
    .then((answer) => answer.json())
    .then(({ settings }) => ({ what: "setting-words", words: settings.words, modules: settings.modules }));
}

function searchPreviewItems({ text }) {
  const word = text.toLowerCase();
  return { what: "items", text, items: PREVIEW_ITEMS.filter(({ item, name }) => `${item} ${name}`.toLowerCase().includes(word)) };
}

const PREVIEW_MANAGE_ANSWERS = {
  desks: () => ({ what: "desks", desks: PREVIEW_DESKS }),
  settings: () => ({ what: "settings", textMax: 200, modules: PREVIEW_MODULES.map((module) => ({ module, total: 20, changed: PREVIEW_CHANGED[module] ?? 0, isWaiting: false, isBroken: module === "rw-bank" })) }),
  "setting-list": ({ module }) => ({ what: "setting-list", module, isBroken: module === "rw-bank", settings: module === "rw-bank" ? [] : PREVIEW_SETTINGS.map(buildPreviewSetting) }),
  "setting-words": readPreviewWords,
  items: searchPreviewItems,
};
