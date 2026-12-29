// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const WHEEL_PLACES = 8;
const EMOTES_PER_COLUMN = 8;
const SHORT_NAME = 14;
const PLACE_RUNES = [1, 2, 4, 6, 7, 8, 9, 11];
const UMLAUTS = { ä: "ae", ö: "oe", ü: "ue", ß: "ss" };

const emoteSearch = byId("emote-search");
const emoteList = byId("emote-list");
let emoteKey = "";
let emoteNames = null;
let emoteLabels = {};
let favoriteNames = [];

function isEmotesOpen() {
  return !byId("hall").hidden && device.dataset.screen === "emotes";
}

function foldName(name) {
  return name.toLowerCase().replace(/[äöüß]/g, (letter) => UMLAUTS[letter]).replace(/[\s_-]+/g, "");
}

function labelOf(name) {
  const plain = name.replace(/[_-]+/g, " ");
  return emoteLabels[name] ?? plain.charAt(0).toUpperCase() + plain.slice(1);
}

function findEmotes() {
  const wanted = foldName(emoteSearch.value);
  return (emoteNames ?? []).filter((name) => foldName(labelOf(name)).includes(wanted) || foldName(name).includes(wanted));
}

function starPath() {
  const points = Array.from({ length: 10 }, (_, i) => polar(i * 36, i % 2 ? 4 : 9));
  return `M${points.join("L")}Z`;
}

function buildEmote(name) {
  const row = build("div", "emote");
  const option = build("button", "emote-play");
  const star = build("button", "emote-star");
  row.dataset.name = name;
  option.type = "button";
  option.append(build("span", "emote-name", labelOf(name)));
  option.addEventListener("click", () => toGame("emote-play", { name }));
  star.type = "button";
  star.append(shape("svg", { viewBox: "-11 -11 22 22", "aria-hidden": "true" }, [shape("path", { d: starPath() })]));
  star.addEventListener("click", () => toGame("emote-favorite", { name }));
  row.append(option, star);
  return row;
}

function markFavorites() {
  for (const row of emoteList.querySelectorAll(".emote")) {
    const star = row.querySelector(".emote-star");
    const isFavorite = favoriteNames.includes(row.dataset.name);
    star.setAttribute("aria-pressed", String(isFavorite));
    star.setAttribute("aria-label", t(isFavorite ? "emotes.unmark" : "emotes.mark", { name: labelOf(row.dataset.name) }));
  }
}

function emptyText() {
  if (!emoteNames) return "";
  return emoteNames.length ? t("emotes.noHit", { search: emoteSearch.value.trim() }) : t("emotes.none");
}

function drawEmotes() {
  const found = findEmotes();
  const columns = found.some((name) => labelOf(name).length > SHORT_NAME) ? 2 : 3;
  const leaves = chunk(found, EMOTES_PER_COLUMN * columns).map((group) => setVars(buildLeaf(...group.map(buildEmote)), { columns }));
  setLeaves(emoteList, leaves);
  emoteList.classList.toggle("searching", Boolean(emoteSearch.value.trim()));
  byId("emote-empty").hidden = found.length > 0;
  byId("emote-empty").textContent = emptyText();
  markFavorites();
}

function buildPlace(name, index) {
  const [x, y] = polar((index + 0.5) * (360 / WHEEL_PLACES), R_STATION);
  const place = build(name ? "button" : "span", `station ${x > 0 ? "right" : "left"}`);
  place.dataset.name = name;
  place.append(buildSeal(PLACE_RUNES[index]));
  if (name) {
    place.type = "button";
    place.append(build("span", "station-name emote-name", labelOf(name)));
    place.addEventListener("click", () => toGame("emote-play", { name }));
  }
  return setVars(place, { x, y, i: index });
}

function drawPlaces() {
  const box = byId("emote-places");
  for (let index = 0; index < WHEEL_PLACES; index += 1) {
    const name = favoriteNames[index] ?? "";
    const place = box.children[index];
    if (!place) box.append(buildPlace(name, index));
    else if (place.dataset.name !== name) place.replaceWith(buildPlace(name, index));
  }
}

function takeEmotes(data) {
  const names = data.names || [];
  const labels = data.labels || {};
  const isNew = JSON.stringify([names, labels]) !== JSON.stringify([emoteNames, emoteLabels]);
  emoteNames = names;
  emoteLabels = labels;
  favoriteNames = data.favorites || [];
  if (isNew) drawEmotes();
  else markFavorites();
  drawPlaces();
}

function searchEmotes() {
  emoteList.dataset.leaf = 0;
  drawEmotes();
}

function openEmotes(data) {
  emoteKey = String(data.key || "").toLowerCase();
  emoteSearch.value = "";
  searchEmotes();
  drawPlaces();
  drawClose(data.key);
  device.dataset.screen = "emotes";
  byId("wheel").hidden = true;
  byId("hall").hidden = false;
  playIntro(device, "short");
  sparkBurst(...centerOf(device), { count: 14, force: 1.2 });
  emoteSearch.focus();
}

function isEmoteKey(event) {
  return event.key.toLowerCase() === emoteKey && (emoteKey.length > 1 || document.activeElement !== emoteSearch);
}

function onEmotesKey(event) {
  if (!isEmotesOpen()) return;
  if (event.key === "Escape" || isEmoteKey(event)) {
    event.preventDefault();
    toGame("close");
  } else if (LEAF_KEYS[event.key]) {
    event.preventDefault();
    turnLeaf(emoteList, LEAF_KEYS[event.key]);
  } else if (event.key === "Enter" && document.activeElement === emoteSearch && emoteSearch.value.trim()) {
    const [name] = findEmotes();
    if (name) toGame("emote-play", { name });
  }
}

emoteSearch.addEventListener("input", searchEmotes);
byId("emote-stop").addEventListener("click", () => toGame("emote-stop"));
byId("hall").addEventListener("mousedown", (event) => {
  if (isEmotesOpen() && event.target !== emoteSearch) event.preventDefault();
});
byId("hall").addEventListener("wheel", (event) => {
  if (isEmotesOpen()) turnLeaf(emoteList, Math.sign(event.deltaY));
});
window.addEventListener("keydown", onEmotesKey);

fromGame("rw-menu:emotes-open", openEmotes);
fromGame("rw-menu:emotes", takeEmotes);
fromGame("rw-menu:close", () => emoteSearch.blur());
