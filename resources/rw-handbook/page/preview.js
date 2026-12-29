// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const PREVIEW_TEXTS = "../locales/de.json";
const PREVIEW_PAUSE_MS = 900;
const PREVIEW_KEYS = [
  ["F2", "keys.mainMenu"],
  ["X", "keys.radialMenu"],
  ["F5", "keys.handbook"],
  ["F6", "keys.emoteMenu"],
  ["K", "keys.emoteWheel"],
  ["C", "keys.gait"],
  ["F", "keys.interact"],
  ["V", "keys.talk"],
  ["B", "keys.voiceRange"],
  ["keyNames.altWheel", "keys.voiceRangeWheel"],
  ["J", "keys.duelAccept"],
  ["N", "keys.duelDecline"],
];

function loadAllTexts(url) {
  return loadPreviewTexts(url)
    .then(() => fetch(url))
    .then((answer) => answer.json())
    .then((tree) => setTexts(textCode, { ...Object.fromEntries(flattenTexts(tree)), ...textTable }));
}

function playHandbook() {
  window.dispatchEvent(new CustomEvent("rw-handbook:open", {
    detail: {
      chapter: decodeURIComponent(location.hash.slice(1)),
      key: "F5",
      keys: PREVIEW_KEYS.map(([name, purpose]) => [t(name), t(purpose)]),
      serverName: t("preview.serverName"),
      rulebook: t("preview.rulebook"),
      locale: textCode,
      texts: textTable,
    },
  }));
}

function comeBack() {
  if (byId("hall").hidden) window.setTimeout(playHandbook, PREVIEW_PAUSE_MS);
}

function startPreview() {
  byId("report").addEventListener("click", comeBack);
  byId("close").addEventListener("click", comeBack);
  window.addEventListener("keydown", comeBack);
  playHandbook();
}

if (!inGame) loadAllTexts(PREVIEW_TEXTS).then(startPreview);
