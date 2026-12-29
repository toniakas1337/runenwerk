// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const REFRESH_MS = 4000;
const SECTIONS = [
  { id: "players", rune: 5, permissions: ["view"] },
  { id: "me", rune: 1, permissions: ["noclip", "heal", "travel"] },
  { id: "staff", rune: 4, permissions: ["view"], spread: "players" },
  { id: "cup", rune: 9, permissions: ["view"] },
  { id: "server", rune: 3, permissions: ["announce", "restart", "environment"] },
  { id: "places", rune: 2, permissions: ["world", "school"] },
  { id: "desks", rune: 8, permissions: ["view"], needs: "hasDesks" },
  { id: "settings", rune: 10, permissions: ["staff"] },
  { id: "log", rune: 7, permissions: ["audit"] },
];
const HOUSES = ["gryffindor", "hufflepuff", "ravenclaw", "slytherin"];

const book = byId("book");
const receivers = {};
const refreshers = {};
const entrances = {};
const finishers = {};
let state = { permissions: [], travel: [], weather: [], jobs: [], limits: {} };
let section = "";
let closeKey = "";
let isOpen = false;
let isFirstIntro = true;
let refreshTimer = null;
let lastAct = {};

function can(permission) {
  return state.permissions.includes(permission);
}

function send(name, data) {
  if (inGame) toGame(name, data);
  else playPreview(name, data || {});
}

function request(what, more) {
  send("fetch", { what, ...more });
}

function act(action, more) {
  if (isBookBusy(book)) return false;
  lastAct = { action, ...more };
  setBookBusy(book, true);
  send("act", lastAct);
  return true;
}

function remind(text, field) {
  showToast("error", text);
  if (!field) return;
  field.closest(".input").classList.add("invalid");
  field.focus();
}

function houseName(house) {
  return HOUSES.includes(house) ? t(`houses.${house}`) : "";
}

function formatTime(at) {
  return new Date(at).toLocaleString(textCode, { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
}

function buildQuietButton(text, run, isRisky) {
  const button = build("button", isRisky ? "button quiet risky" : "button quiet", text);
  button.type = "button";
  button.addEventListener("click", run);
  return button;
}

function buildIdlePage(rune, ...texts) {
  return [...texts.map((text) => build("p", "page-empty", text)), buildPageSigil(rune)];
}

function readNumber(field) {
  const number = Number(field.value);
  return field.value.trim() !== "" && Number.isInteger(number) ? number : null;
}

function readText(field) {
  return field.value.replace(/\s+/g, " ").trim();
}

function submitOnEnter(field) {
  field.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" || event.shiftKey || event.isComposing) return;
    event.preventDefault();
    if (!event.repeat) field.form.requestSubmit();
  });
}

function refresh() {
  if (isOpen && refreshers[section]) refreshers[section]();
}

function openSection(id) {
  const entry = SECTIONS.find((other) => other.id === id);
  if (!entry) return;
  section = id;
  showSpread(book, id, entry.spread);
  if (entrances[id]) entrances[id]();
  refresh();
}

function showSender(name) {
  const [before, after] = t("announce.hint").split("{sender}");
  byId("announce-hint").replaceChildren(before, build("span", "", name), after ?? "");
}

function openPanel(data) {
  const isLong = isFirstIntro && !isReducedMotion;
  setTexts(data.locale, data.texts);
  state = { ...state, ...data };
  closeKey = String(data.key || "").toLowerCase();
  isOpen = true;
  isFirstIntro = false;
  setBookBusy(book, false);
  byId("roles").textContent = state.roles || "";
  showSender(state.serverName || "");
  byId("hint").textContent = data.key ? t("hint.key", { key: data.key }) : t("hint.escape");
  for (const part of document.querySelectorAll("[data-permission]")) part.hidden = !can(part.dataset.permission);
  const allowed = SECTIONS.filter((entry) => entry.permissions.some(can) && (!entry.needs || state[entry.needs]));
  showBookmarks(book, allowed.map((entry) => entry.id));
  setUpSections();
  byId("hall").hidden = false;
  playIntro(book, isLong ? "long" : "short");
  openSection(allowed.some((entry) => entry.id === section) ? section : allowed[0]?.id ?? "");
  sealBurst(book, { count: isLong ? 48 : 12, force: isLong ? 2.4 : 1.1 });
  clearInterval(refreshTimer);
  refreshTimer = setInterval(refresh, REFRESH_MS);
}

function rest() {
  isOpen = false;
  clearInterval(refreshTimer);
  refreshTimer = null;
  restBook(book);
  byId("hall").hidden = true;
  clearSparks();
}

function leave() {
  rest();
  toGame("close");
}

function takeReply(data) {
  setBookBusy(book, false);
  if (data.text) showToast(data.ok ? "success" : "error", String(data.text));
  if (!data.ok) {
    refuseOnBook(book);
    return;
  }
  sealBurst(book, { count: 36, force: 2.2 });
  closeAnswered();
  if (finishers[data.action]) finishers[data.action](lastAct);
  refresh();
}

function isTypingInto(target) {
  return ["INPUT", "TEXTAREA"].includes(target.tagName);
}

function onKey(event) {
  if (!isOpen) return;
  const isTyping = isTypingInto(event.target) && event.key.length === 1;
  const wantsOut = event.key === "Escape" ? !liftSlip(book) : !isTyping && event.key.toLowerCase() === closeKey;
  if (event.key === "Escape" || wantsOut) event.preventDefault();
  if (wantsOut) leave();
}

setUpBook(book, { sections: SECTIONS.map(({ id, rune }) => ({ id, rune, text: `sections.${id}` })), label: "sections.label", onChoose: openSection });
byId("close").addEventListener("click", leave);
window.addEventListener("keydown", onKey);
document.addEventListener("input", (event) => event.target.closest(".input")?.classList.remove("invalid"));

fromGame("rw-panel:open", openPanel);
fromGame("rw-panel:close", rest);
fromGame("rw-panel:reply", takeReply);
fromGame("rw-panel:data", (data) => {
  if (receivers[data.what]) receivers[data.what](data);
});
window.addEventListener("load", () => {
  loadFonts();
  toGame("ready");
});
