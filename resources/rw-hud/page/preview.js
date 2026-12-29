// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const PREVIEW_STATE = {
  name: "Elspeth Marlowe",
  house: "ravenclaw",
  houseName: "Ravenclaw",
  cash: 43,
  balance: 120,
  needs: { hunger: 62, thirst: 48, state: "normal", hungry: false, thirsty: false },
  place: "Hogsmeade",
  time: { hour: 21, minute: 40, scale: 1 },
  tier: 1,
  tiers: [8, 25, 60],
  keyLabel: "B",
  talking: false,
  microphone: true,
  combat: {
    order: [1, 2, 3, 4],
    lowHealth: 0.35,
    keys: { slots: ["1", "2", "3", "4"], sets: "F1–F4", potion: "G" },
    device: { right: 0.02, bottom: 0.014, size: 0.31 },
    spellsOnly: { right: 0.02, bottom: 0.12, size: 0.31 },
    healthOnly: { right: 0.34, bottom: 0.014, size: 0.2 },
    map: { ring: false, left: 0.027, bottom: 0.023, size: 0.246 },
    tool: { frame: false, left: 0.289, bottom: 0.061, size: 0.09 },
  },
};
const PREVIEW_LONG = {
  name: "Theodora Wilhelmina Featherstone",
  place: "Grounds south of the Forbidden Forest",
  cash: 250000,
  balance: 999999,
};
const PREVIEW_PLACES = ["Hogsmeade", "Hogwarts", "Grounds"];
const PREVIEW_HOUSES = ["Gryffindor", "Hufflepuff", "Ravenclaw", "Slytherin", ""];
const PREVIEW_REASON = "We are rolling out a new version.";
const PREVIEW_PARTS = { on: true, location: true, character: true, voice: true, spells: true, health: true, hints: true, map: true };
const PREVIEW_SETS = [
  ["Incendio", "Levioso", null, "Expelliarmus"],
  ["Accio", "Revelio", "Bombarda", "Protego"],
  ["Diffindo", "ArrestoMomentum", "FiendFyre", "Transformation"],
  ["Alohomora_L2", "SomethingNew", null, null],
];
const PREVIEW_COMBAT = { set: 0, now: 260, max: 260, potions: 6, cooldown: null };
const PREVIEW_NEEDS = {
  fed: { hunger: 100, thirst: 100, state: "fed", hungry: false, thirsty: false },
  low: { hunger: 14, thirst: 9, state: "low", hungry: true, thirsty: true },
  hungry: { hunger: 17, thirst: 55, state: "low", hungry: true, thirsty: false },
};
const PREVIEW_BUTTONS = [
  ["Change place", () => play("rw-hud:part", { place: takeNext(PREVIEW_PLACES, state.place) })],
  ["Six hours on", () => play("rw-hud:part", { time: { hour: (Math.floor(minutes / 60) + 6) % 24, minute: 0, scale: 1 } })],
  ["Get cash", () => play("rw-hud:part", { cash: state.cash + 12 })],
  ["Spend cash", () => play("rw-hud:part", { cash: Math.max(0, state.cash - 5) })],
  ["Salary to the account", () => play("rw-hud:part", { balance: Number(state.balance) + 250 })],
  ["No account", () => play("rw-hud:part", { balance: state.balance == null ? 120 : null })],
  ["Eat something", eatInPreview],
  ["Well fed", () => play("rw-hud:part", { needs: PREVIEW_NEEDS.fed })],
  ["Hungry", () => play("rw-hud:part", { needs: PREVIEW_NEEDS.hungry })],
  ["Hungry and thirsty", () => play("rw-hud:part", { needs: PREVIEW_NEEDS.low })],
  ["No needs", () => play("rw-hud:part", { needs: state.needs ? null : PREVIEW_STATE.needs })],
  ["Change tier", () => play("rw-hud:speech", { tier: (state.tier + 1) % 3 })],
  ["Talk", () => play("rw-hud:speech", { talking: !state.talking })],
  ["Microphone off", () => play("rw-hud:speech", { microphone: !state.microphone })],
  ["Announce restart", () => play("rw-hud:restart", { remaining: 300000, reason: PREVIEW_REASON })],
  ["Last seconds", () => play("rw-hud:restart", { remaining: 12000, reason: PREVIEW_REASON })],
  ["Cancel restart", () => play("rw-hud:restart", {})],
  ["Change house", changeHouse],
  ["Long names", () => play("rw-hud:part", PREVIEW_LONG)],
  ["Show again", () => play("rw-hud:state", { ...PREVIEW_STATE, ...state })],
  ["Place and time", () => togglePart("location")],
  ["Character", () => togglePart("character")],
  ["Voice", () => togglePart("voice")],
  ["Whole hud", () => togglePart("on")],
  ["Next spell set", () => fight({ set: (previewCombat.set + 1) % PREVIEW_SETS.length, cooldown: null })],
  ["Cast the second spell", () => fight({ cooldown: { remaining: 8, total: 8, paused: false } })],
  ["Lose health", () => fight({ now: Math.max(0, previewCombat.now - 57) })],
  ["Full health", () => fight({ now: previewCombat.max })],
  ["Drink a potion", () => fight({ potions: Math.max(0, (previewCombat.potions ?? 0) - 1), now: previewCombat.max })],
  ["Potions unreadable", () => fight({ potions: previewCombat.potions === null ? 6 : null })],
  ["Spells", () => toggleCombat("spells")],
  ["Health", () => toggleCombat("health")],
  ["Key hints", () => togglePart("hints")],
  ["Map ring and tool frame", showFrames],
];

let previewParts = PREVIEW_PARTS;
let previewCombat = PREVIEW_COMBAT;

function play(name, data) {
  window.dispatchEvent(new CustomEvent(name, { detail: data }));
}

function takeNext(list, current) {
  return list[(list.indexOf(current) + 1) % list.length];
}

function changeHouse() {
  const houseName = takeNext(PREVIEW_HOUSES, state.houseName);
  play("rw-hud:part", { house: houseName.toLowerCase(), houseName });
}

function eatInPreview() {
  const needs = state.needs || PREVIEW_STATE.needs;
  const hunger = Math.min(100, needs.hunger + 35);
  play("rw-hud:part", { needs: { ...needs, hunger, hungry: false, state: needs.thirsty ? "low" : "normal" } });
}

function togglePart(part) {
  previewParts = { ...previewParts, [part]: !previewParts[part] };
  play("rw-hud:display", previewParts);
}

function fight(change) {
  previewCombat = { ...previewCombat, ...change };
  const { set, now, max, potions, cooldown } = previewCombat;
  const slots = PREVIEW_SETS[set].map((spell, i) => spell && { spell, cooldown: i === 1 ? cooldown : null });
  play("rw-hud:combat", {
    number: 1,
    spells: previewParts.spells ? { set, slots } : null,
    health: previewParts.health ? { now, max } : null,
    potions: previewParts.health ? potions : null,
  });
  previewCombat = { ...previewCombat, cooldown: null };
}

function toggleCombat(part) {
  togglePart(part);
  fight({});
}

function showFrames() {
  const { map, tool, ...others } = state.combat;
  play("rw-hud:state", { ...state, combat: { ...others, map: { ...map, ring: !map.ring }, tool: { ...tool, frame: !tool.frame } } });
}

function buildPreview() {
  const style = build("link");
  const bar = build("div", "preview");
  style.rel = "stylesheet";
  style.href = "preview.css";
  for (const [label, run] of PREVIEW_BUTTONS) {
    const button = build("button", "", label);
    button.type = "button";
    button.addEventListener("click", run);
    bar.append(button);
  }
  document.head.append(style);
  document.body.append(bar);
}

function startPreview() {
  buildPreview();
  play("rw-hud:state", { ...PREVIEW_STATE, locale: textCode, texts: textTable });
  play("rw-hud:display", PREVIEW_PARTS);
  fight({});
}

if (!inGame) loadPreviewTexts("../locales/de.json").then(startPreview);
