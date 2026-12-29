// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const PREVIEW_TEXTS = "../locales/de.json";
const PREVIEW_KEYS = { accept: "J", decline: "N", withdraw: "N" };
const PREVIEW_OPPONENT = "Cassius Thorne";
const PREVIEW_LONG_NAME = "Bartholomew Featherstonehaugh-Wy";

function buildPreviewRuns(result) {
  return {
    "": [
      [0, { kind: "challenged", name: PREVIEW_OPPONENT, remaining: 9000, keys: PREVIEW_KEYS }],
      [9000, { kind: "countdown", name: PREVIEW_OPPONENT, remaining: 5000 }],
      [14000, { kind: "running", name: PREVIEW_OPPONENT, remaining: 300000 }],
      [22000, { kind: "end", name: PREVIEW_OPPONENT, line: result.won }],
    ],
    "#challenge": [[0, { kind: "challenged", name: PREVIEW_OPPONENT, remaining: 30000, keys: PREVIEW_KEYS }]],
    "#deadline": [[0, { kind: "challenged", name: PREVIEW_OPPONENT, remaining: 8000, keys: PREVIEW_KEYS }]],
    "#waiting": [[0, { kind: "challenging", name: PREVIEW_OPPONENT, remaining: 30000, keys: PREVIEW_KEYS }]],
    "#countdown": [
      [0, { kind: "countdown", name: PREVIEW_OPPONENT, remaining: 5000 }],
      [5000, { kind: "running", name: PREVIEW_OPPONENT, remaining: 300000 }],
    ],
    "#duel": [[0, { kind: "running", name: PREVIEW_OPPONENT, remaining: 300000 }]],
    "#end": [[0, { kind: "end", name: PREVIEW_OPPONENT, line: result.aborted }]],
    "#long": [
      [0, { kind: "challenged", name: PREVIEW_LONG_NAME, remaining: 30000, keys: { accept: "Page Up", decline: "Page Down" } }],
      [8000, { kind: "challenging", name: PREVIEW_LONG_NAME, remaining: 30000, keys: {} }],
      [16000, { kind: "countdown", name: PREVIEW_LONG_NAME, remaining: 5000 }],
      [21000, { kind: "running", name: PREVIEW_LONG_NAME, remaining: 300000 }],
      [29000, { kind: "end", name: PREVIEW_LONG_NAME, line: result.lost }],
    ],
  };
}

function playPreview(run) {
  for (const [at, data] of run) {
    window.setTimeout(() => window.dispatchEvent(new CustomEvent("rw-duel:card", { detail: data })), at);
  }
}

function startPreview(tree) {
  const [mark, light] = location.hash.split("-");
  const runs = buildPreviewRuns(tree.result);
  document.documentElement.className = light === "bright" ? "backdrop bright" : "backdrop";
  playPreview(runs[mark] || runs[""]);
}

if (!inGame) {
  loadPreviewTexts(PREVIEW_TEXTS)
    .then(() => fetch(PREVIEW_TEXTS))
    .then((answer) => answer.json())
    .then(startPreview);
}
