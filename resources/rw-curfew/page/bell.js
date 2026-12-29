// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const STAY_MS = { call: 8000, hint: 4500 };
const LEAVE_MS = 520;

let timers = {};

function quiet(kind) {
  byId(kind).hidden = true;
  timers = { ...timers, [kind]: 0 };
  if (!Object.values(timers).some(Boolean)) toGame("silent", {});
}

function fade(kind) {
  byId(kind).classList.add("leaving");
  timers = { ...timers, [kind]: window.setTimeout(() => quiet(kind), LEAVE_MS) };
}

function appear(kind) {
  const box = byId(kind);
  window.clearTimeout(timers[kind]);
  box.hidden = true;
  box.classList.remove("leaving");
  void box.offsetWidth;
  box.hidden = false;
  timers = { ...timers, [kind]: window.setTimeout(() => fade(kind), STAY_MS[kind]) };
}

function ringBell({ kind, title, text, locale, texts }) {
  if (!STAY_MS[kind]) return;
  setTexts(locale, texts);
  byId(kind === "call" ? "call-text" : "hint").textContent = t(text);
  if (kind === "call") byId("call-title").textContent = t(title);
  appear(kind);
}

fromGame("rw-curfew:bell", ringBell);
toGame("ready", {});
