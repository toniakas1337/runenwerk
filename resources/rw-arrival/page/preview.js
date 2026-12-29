// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const PREVIEW_PAUSE_MS = 900;
const PREVIEW_HOUSES = [
  { key: "gryffindor", label: "Gryffindor" },
  { key: "hufflepuff", label: "Hufflepuff" },
  { key: "ravenclaw", label: "Ravenclaw" },
  { key: "slytherin", label: "Slytherin" },
];

function play(name, data) {
  window.dispatchEvent(new CustomEvent(name, { detail: data }));
}

function playHat() {
  play("rw-arrival:hat", { name: "Elspeth Marlowe", houses: PREVIEW_HOUSES, locale: textCode, texts: textTable });
}

function answer() {
  if (location.hash === "#error") play("rw-arrival:error", {});
  else if (location.hash === "#alternative") play("rw-arrival:house", { house: alternative, wish, isWish: false });
  else play("rw-arrival:house", { house: wish, wish, isWish: true });
}

function startPreview() {
  byId("put-on").addEventListener("click", answer);
  byId("continue").addEventListener("click", () => window.setTimeout(playHat, PREVIEW_PAUSE_MS));
  playHat();
}

if (!inGame) loadPreviewTexts("../locales/de.json").then(startPreview);
