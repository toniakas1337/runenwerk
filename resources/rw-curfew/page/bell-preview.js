// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const PREVIEW_LINES = {
  start: { kind: "call", title: "bell.startTitle", text: "bell.start.student" },
  catcher: { kind: "call", title: "bell.startTitle", text: "bell.start.catcher" },
  end: { kind: "call", title: "bell.endTitle", text: "bell.end" },
  hint: { kind: "hint", title: "", text: "bell.hint2" },
};

function startPreview() {
  const line = PREVIEW_LINES[window.location.hash.slice(1)] ?? PREVIEW_LINES.start;
  document.body.style.background = "linear-gradient(160deg, #26303a, #12181c 55%, #3a3024)";
  window.dispatchEvent(new CustomEvent("rw-curfew:bell", { detail: { ...line, locale: textCode, texts: textTable } }));
}

if (!inGame) loadPreviewTexts("../locales/de.json").then(startPreview);
