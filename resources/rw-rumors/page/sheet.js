// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const TILTS = [-1.6, 0.9, -0.5, 1.7, -1.1, 0.4, 1.2];

function tiltOf(id) {
  return `${TILTS[id % TILTS.length]}deg`;
}

function buildSheet({ id, title, text, hand, signature }) {
  const sheet = build("article", `sheet ${hand}`);
  if (title) sheet.append(build("h3", "sheet-title", title));
  sheet.append(build("p", "sheet-text", text), build("p", signature ? "sheet-name" : "sheet-name unsigned", signature || t("sheet.unsigned")));
  return setVars(sheet, { tilt: tiltOf(id) });
}
