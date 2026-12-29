// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const REPORT_MIN = 12;
const MARK = "**";
const TURN_KEYS = { ArrowRight: 1, ArrowLeft: -1 };
const SCROLL_KEYS = { ArrowDown: 0.2, ArrowUp: -0.2, PageDown: 0.85, PageUp: -0.85 };

const sections = [...document.querySelectorAll("#content section")];
const stations = sections.map((section, index) => buildStation(section, index, turnTo));
let hotkey = "";
let chapter = 0;

function replay(el) {
  el.hidden = true;
  void el.offsetWidth;
  el.hidden = false;
}

function showChapter(index) {
  chapter = index;
  for (const section of sections) section.hidden = true;
  byId("sign").firstElementChild.setAttribute("d", RUNES[Number(sections[index].dataset.rune)]);
  replay(sections[index]);
  replay(byId("mark"));
  byId("content").scrollTop = 0;
  stations.forEach((station, position) => station.setAttribute("aria-current", String(position === index)));
}

function turnTo(index) {
  if (index === chapter) return;
  showChapter(index);
  swingTo(index);
}

function titleOf(section) {
  return t(`chapters.${section.dataset.chapter}.title`);
}

function findChapter(wish) {
  const start = String(wish || "").toLowerCase();
  if (!start) return 0;
  const hit = sections.findIndex((section) => section.dataset.chapter.startsWith(start));
  if (hit >= 0) return hit;
  return Math.max(0, sections.findIndex((section) => titleOf(section).toLowerCase().startsWith(start)));
}

function writeMarked(el, text) {
  const parts = text.split(MARK).map((part, index) => (index % 2 ? build("strong", "", part) : part));
  el.replaceChildren(...parts.filter(Boolean));
}

function markTexts() {
  for (const el of byId("content").querySelectorAll("[data-t]")) {
    if (el.textContent.includes(MARK)) writeMarked(el, el.textContent);
  }
}

function buildCombo(name) {
  const combo = build("span", "combo");
  name.split(" + ").forEach((part, position) => {
    if (position) combo.append(build("i", "", "+"));
    combo.append(build("kbd", "", part));
  });
  return combo;
}

function drawKeys(keys) {
  const rows = keys.map(([name, purpose]) => {
    const row = build("li");
    row.append(buildCombo(String(name)), build("span", "", purpose));
    return row;
  });
  byId("keys").replaceChildren(...rows);
}

function numberStars() {
  for (const list of document.querySelectorAll(".stars")) {
    [...list.children].forEach((row, n) => setVars(row, { n }));
  }
}

function complain(text) {
  byId("error").textContent = text;
  byId("field").classList.toggle("invalid", Boolean(text));
}

function countCharacters() {
  byId("counter").textContent = t("form.counter", { count: byId("text").value.length, max: byId("text").maxLength });
}

function hideHandbook() {
  byId("hall").hidden = true;
  closeDial();
}

function openHandbook(data) {
  setTexts(data.locale, data.texts);
  markTexts();
  hotkey = String(data.key || "").toLowerCase();
  drawKeys(data.keys || []);
  byId("server-name").textContent = data.serverName || "";
  writeMarked(byId("rules-line"), t("chapters.rules.full", { url: data.rulebook || "" }));
  byId("rules-line").hidden = !data.rulebook;
  numberStars();
  byId("hint").textContent = data.key ? t("hint", { key: data.key }) : "";
  byId("close").replaceChildren(t("close"), ...[data.key, "Esc"].filter(Boolean).map((name) => build("kbd", "", name)));
  byId("text").value = "";
  countCharacters();
  complain("");
  byId("hall").hidden = false;
  showChapter(findChapter(data.chapter));
  openDial(chapter);
}

function closeHandbook() {
  hideHandbook();
  toGame("close");
}

function sendReport() {
  const text = byId("text").value.replace(/\s+/g, " ").trim().slice(0, byId("text").maxLength);
  if (text.length < REPORT_MIN) {
    complain(t("form.tooShort"));
    byId("text").focus();
    return;
  }
  hideHandbook();
  toGame("report", { text });
}

function onKey(event) {
  const isInField = event.target === byId("text");
  const closes = event.key === "Escape" || (!isInField && event.key.toLowerCase() === hotkey);
  if (byId("hall").hidden || (isInField && !closes)) return;
  if (closes) closeHandbook();
  else if (TURN_KEYS[event.key]) turnTo(Math.max(0, Math.min(sections.length - 1, chapter + TURN_KEYS[event.key])));
  else if (SCROLL_KEYS[event.key]) byId("content").scrollBy({ top: SCROLL_KEYS[event.key] * byId("content").clientHeight, behavior: "smooth" });
  else return;
  event.preventDefault();
}

byId("stations").append(...stations);
byId("close").addEventListener("click", closeHandbook);
byId("report").addEventListener("click", sendReport);
byId("text").addEventListener("input", () => {
  countCharacters();
  complain("");
});
window.addEventListener("keydown", onKey);

fromGame("rw-handbook:open", openHandbook);
loadFonts();
toGame("ready");
