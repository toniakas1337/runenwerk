// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const PREVIEW_TEXTS = "../locales/de.json";
const PREVIEW_CONDITION = "rw-combat:condition";
const PREVIEW_HELP = "rw-combat:help";
const PREVIEW_NAME = "Cassius Thorne";
const PREVIEW_LONG_NAME = "Bartholomew Featherstonehaugh-Wy";
const PREVIEW_OFF = { kind: "off" };
const PREVIEW_WEAK = { kind: "weak", remaining: 300000, duration: 300000 };

function buildPreviewRuns(tree) {
  const potion = tree.potion.name;
  const downed = { kind: "downed", remaining: 300000, duration: 300000, potion, helper: "", helpRemaining: 0 };
  const noPotion = fillText(tree.help.needsPotion, { potion });
  return {
    "": [
      [0, PREVIEW_CONDITION, downed],
      [7000, PREVIEW_CONDITION, { ...downed, remaining: 293000, helper: PREVIEW_NAME, helpRemaining: 6000 }],
      [13000, PREVIEW_CONDITION, PREVIEW_OFF],
      [14000, PREVIEW_HELP, { kind: "near", name: PREVIEW_NAME, reason: "", key: "H" }],
      [19000, PREVIEW_HELP, { kind: "helping", name: PREVIEW_NAME, remaining: 6000 }],
      [25000, PREVIEW_HELP, PREVIEW_OFF],
      [25000, PREVIEW_CONDITION, PREVIEW_WEAK],
    ],
    "#downed": [[0, PREVIEW_CONDITION, downed]],
    "#end": [[0, PREVIEW_CONDITION, { ...downed, remaining: 8000 }]],
    "#aid": [[0, PREVIEW_CONDITION, { ...downed, remaining: 120000, helper: PREVIEW_LONG_NAME, helpRemaining: 6000 }]],
    "#weak": [[0, PREVIEW_CONDITION, PREVIEW_WEAK]],
    "#near": [[0, PREVIEW_HELP, { kind: "near", name: PREVIEW_NAME, reason: "", key: "H" }]],
    "#without": [[0, PREVIEW_HELP, { kind: "near", name: PREVIEW_NAME, reason: noPotion, key: "H" }]],
    "#helping": [[0, PREVIEW_HELP, { kind: "helping", name: PREVIEW_NAME, remaining: 6000 }]],
    "#long": [
      [0, PREVIEW_HELP, { kind: "near", name: PREVIEW_LONG_NAME, reason: "", key: "" }],
      [0, PREVIEW_CONDITION, { ...PREVIEW_WEAK, remaining: 45000 }],
    ],
  };
}

function playPreview(run) {
  for (const [at, name, data] of run) {
    window.setTimeout(() => window.dispatchEvent(new CustomEvent(name, { detail: data })), at);
  }
}

function startPreview(tree) {
  const [mark, light] = location.hash.split("-");
  const runs = buildPreviewRuns(tree);
  document.documentElement.className = light === "bright" ? "backdrop bright" : "backdrop";
  playPreview(runs[mark] || runs[""]);
}

if (!inGame) {
  loadPreviewTexts(PREVIEW_TEXTS)
    .then(() => fetch(PREVIEW_TEXTS))
    .then((answer) => answer.json())
    .then(startPreview);
}
