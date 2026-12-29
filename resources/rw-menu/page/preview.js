// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const PREVIEW_TEXTS = "../locales/de.json";
const PREVIEW_SECTIONS = ["personal", "school", "belongings", "emotes", "actions", "options"];
const PREVIEW_STAFF = [["staff-panel", "options"]];
const PREVIEW_ENTRIES = [
  ["wand", "personal"],
  ["gait", "personal"],
  ["duty", "personal"],
  ["jobs", "personal"],
  ["chronicle", "personal"],
  ["curfew", "personal"],
  ["lodging", "personal"],
  ["societies", "personal"],
  ["schoolbook", "school"],
  ["homework", "school"],
  ["housetask", "school"],
  ["library", "school"],
  ["paper", "school"],
  ["club", "school"],
  ["eat", "belongings"],
  ["potions", "belongings"],
  ["post", "belongings"],
  ["pet", "belongings"],
  ["pranks", "belongings"],
  ["rumors", "belongings"],
  ["wave", "emotes"],
  ["bow", "emotes"],
  ["clap", "emotes"],
  ["laugh", "emotes"],
  ["sit", "emotes"],
  ["secret-sign", "emotes"],
  ["all-emotes", "emotes"],
  ["stop-emote", "emotes"],
  ["duel-challenge", "actions"],
  ["revive", "actions"],
  ["trade", "actions"],
  ["unstuck", "actions"],
  ["main-menu", "options"],
  ["handbook", "options"],
  ["hud", "options"],
  ["voice", "options"],
  ["report", "options"],
];
const PREVIEW_CHALLENGE = [
  ["curfew-catch", "actions"],
  ["pranks-catch", "actions"],
  ["duel-accept", "actions"],
  ["duel-decline", "actions"],
];
const PREVIEW_EXTRAS = ["client.wand.draw", "entries.duel-withdraw", "entries.duel-forfeit", "preview.dance", "preview.cheer"];
const PREVIEW_SHORTCUTS = [
  ["to-handbook", "F5"],
  ["to-emote-menu", "F6"],
  ["to-staff-panel", "F7"],
];
const PREVIEW_CUP = [
  ["ravenclaw", 140],
  ["slytherin", 115],
  ["gryffindor", 90],
  ["hufflepuff", 35],
];
const PREVIEW_KEYS = [
  ["F2", "menu"],
  ["X", "wheel"],
  ["F5", "handbook"],
  ["F6", "emoteMenu"],
  ["K", "emoteWheel"],
  ["C", "stopEmote"],
  ["F", "interact"],
  ["V", "talk"],
  ["B", "voice"],
  ["altWheel", "gait"],
  ["F7", "staffPanel"],
  ["T", "chat"],
  ["leftAlt", "cursor"],
];

const PREVIEW_EMOTES = ["entries.wave", "entries.bow", "entries.clap", "entries.laugh", "preview.dance", "preview.cheer"];
const PREVIEW_EMOTE_AMOUNT = 62;

let previewTexts = {};
let previewFavorites = [];

function sample(key, values = {}) {
  return fillText(previewTexts[key] ?? key, values);
}

function play(name, data) {
  window.dispatchEvent(new CustomEvent(name, { detail: data }));
}

function previewEntry([id, section]) {
  return { id, section, name: sample(`entries.${id}`) };
}

function fillSection(section) {
  const own = PREVIEW_ENTRIES.filter((entry) => entry[1] === section).map(previewEntry);
  const extras = PREVIEW_EXTRAS.map((key, index) => ({ id: `${section}-${index}`, section, name: sample(key) }));
  return [...own, ...extras].slice(0, 8);
}

function previewData() {
  return {
    name: "Elspeth Marlowe",
    house: { id: "ravenclaw", name: sample("houses.ravenclaw") },
    jobs: [{ name: sample("preview.job"), grade: sample("preview.grade"), onDuty: true }],
    roles: [sample("preview.role")],
    cash: 43,
    account: { number: "HMP-0000002K", balance: 1250 },
    cup: PREVIEW_CUP.map(([house, points]) => ({ house, points, name: sample(`houses.${house}`) })),
    keys: PREVIEW_KEYS.map(([key, purpose]) => [previewTexts[`preview.${key}`] ?? key, sample(`preview.keys.${purpose}`)]),
  };
}

function playWheel() {
  const challenge = { front: "actions", notice: sample("client.duel.challengedBy", { name: "Tobias Quill" }) };
  const entries = {
    "#full": PREVIEW_SECTIONS.flatMap(fillSection),
    "#duel": [...PREVIEW_CHALLENGE, ...PREVIEW_ENTRIES.filter(([id]) => id !== "duel-challenge")].map(previewEntry),
    "#staff": [...PREVIEW_ENTRIES, ...PREVIEW_STAFF].map(previewEntry),
  };
  play("rw-menu:wheel", {
    sections: PREVIEW_SECTIONS.map((id) => ({ id, name: sample(`sections.${id}`) })),
    entries: entries[location.hash] || PREVIEW_ENTRIES.map(previewEntry),
    key: "X",
    ...(location.hash === "#duel" ? challenge : {}),
  });
}

function playMenu() {
  play("rw-menu:menu", { key: "F2", shortcuts: PREVIEW_SHORTCUTS.map(([id, key]) => ({ id, key, name: sample(`shortcuts.${id}`) })) });
  play("rw-menu:hud", { on: true, location: true, character: true, voice: true, spells: true, health: true, hints: true, map: true, tier: 1, tiers: [8, 25, 60], missing: ["map"] });
  play("rw-menu:data", previewData());
}

function previewEmoteNames() {
  return Array.from({ length: PREVIEW_EMOTE_AMOUNT }, (_, i) => {
    const lap = Math.floor(i / PREVIEW_EMOTES.length);
    return `${sample(PREVIEW_EMOTES[i % PREVIEW_EMOTES.length]).toLowerCase()}${lap ? lap + 1 : ""}`;
  }).sort((a, b) => a.localeCompare(b));
}

function passPreviewEmotes() {
  play("rw-menu:emotes", { names: previewEmoteNames(), favorites: previewFavorites });
}

function playEmotes() {
  previewFavorites = previewEmoteNames().slice(0, 3);
  play("rw-menu:emotes-open", { key: "F6" });
  passPreviewEmotes();
}

function tryFavorite(event) {
  const name = event.target.closest(".emote-star")?.parentElement.dataset.name;
  if (!name) return;
  previewFavorites = previewFavorites.includes(name) ? previewFavorites.filter((one) => one !== name) : [...previewFavorites, name];
  passPreviewEmotes();
}

function tryOut(event) {
  if (event.repeat) return;
  if (event.key === "Escape" || (event.key === "F2" && isMenuOpen()) || (event.key === "F6" && isEmotesOpen())) play("rw-menu:close", {});
  else if (event.key === "F2") playMenu();
  else if (event.key === "F6") playEmotes();
  else if (event.key.toLowerCase() === "x" && byId("hall").hidden) playWheel();
  else return;
  event.preventDefault();
}

function startPreview(tree) {
  previewTexts = Object.fromEntries(flattenTexts(tree));
  window.addEventListener("keydown", tryOut);
  byId("close").addEventListener("click", () => play("rw-menu:close", {}));
  emoteList.addEventListener("click", tryFavorite);
  if (["#wheel", "#full", "#duel", "#staff"].includes(location.hash)) playWheel();
  else if (location.hash === "#emotes") playEmotes();
  else playMenu();
}

if (!inGame) {
  loadPreviewTexts(PREVIEW_TEXTS)
    .then(() => fetch(PREVIEW_TEXTS))
    .then((answer) => answer.json())
    .then(startPreview);
}
