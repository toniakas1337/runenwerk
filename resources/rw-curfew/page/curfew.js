// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const BUSY_MS = 4000;
const TABS = ["own", "tonight", "person"];

const recordBox = byId("record");
let current = null;
let chosen = null;
let tab = TABS[0];
let busyTimer = 0;

function dispatch(name, data) {
  if (inGame) toGame(name, data);
  else playPreview(name, data);
}

function setBusy(isBusy) {
  window.clearTimeout(busyTimer);
  recordBox.classList.toggle("busy", isBusy);
  if (isBusy) busyTimer = window.setTimeout(() => setBusy(false), BUSY_MS);
}

function look(characterId) {
  if (recordBox.classList.contains("busy")) return;
  setBusy(true);
  dispatch("look", { characterId });
}

function timeLabel(at) {
  return new Date(at).toLocaleString(textCode, { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });
}

function catcherLabel({ catcher, role }) {
  return role ? t("caughtByRole", { name: catcher, role }) : t("caughtBy", { name: catcher });
}

function buildEntry(entry, n) {
  const row = build("li", "entry");
  const words = build("div", "what");
  const isNight = tab === "tonight";
  words.append(build("strong", "", isNight ? entry.name : timeLabel(entry.at)));
  words.append(build("span", "caption", isNight ? `${timeLabel(entry.at)}, ${catcherLabel(entry)}` : catcherLabel(entry)));
  const cost = entry.points ? plural("points", entry.points) : t("points.none");
  row.append(words, build("i", "leader"), build("span", entry.points ? "cost charged" : "cost", cost));
  return setVars(row, { n });
}

function showSummary(subject, amount, period) {
  byId("subject").textContent = subject;
  byId("amount").textContent = amount;
  byId("period").textContent = period;
}

function showSheet({ name, house, count, points, isYear, days }) {
  const subject = house ? `${name}, ${t(`houses.${house}`)}` : name;
  const span = isYear ? t("spanYear") : plural("spanDays", days);
  const period = points ? `${span}, ${plural("lost", points)}` : span;
  showSummary(subject, count ? plural("count", count) : t("count.never"), period);
}

function showEntries(entries, emptyText) {
  byId("entries").replaceChildren(...entries.map(buildEntry));
  byId("empty").textContent = entries.length ? "" : emptyText;
  byId("empty").hidden = entries.length > 0;
  byId("sheet").scrollTop = 0;
}

function showOwn() {
  showSheet(current.own);
  showEntries(current.own.entries, t("empty.own"));
}

function showTonight() {
  const { tonight } = current;
  showSummary("", tonight.length ? plural("tonightCount", tonight.length) : "", tonight.length ? t("tonightNote") : "");
  showEntries(tonight, t("empty.tonight"));
}

function showPerson() {
  if (!chosen) {
    showSummary("", "", "");
    showEntries([], current.nearby.length ? t("empty.choose") : "");
    return;
  }
  showSheet(chosen);
  showEntries(chosen.entries, t("empty.person", { name: chosen.name }));
}

function showCompany() {
  const { nearby, metres } = current;
  byId("company").hidden = tab !== "person";
  byId("company-hint").textContent = nearby.length ? t("nearby.choose") : t("nearby.nobody", { metres: metres.toLocaleString(textCode) });
  byId("people").replaceChildren(
    ...nearby.map(({ id, name }) => {
      const person = build("button", "button quiet", name);
      person.type = "button";
      person.addEventListener("click", () => look(id));
      return person;
    }),
  );
}

const SHEETS = { own: showOwn, tonight: showTonight, person: showPerson };

function switchTab(next) {
  tab = next;
  for (const button of byId("tabs").children) button.setAttribute("aria-selected", String(button.dataset.tab === tab));
  byId("summary").hidden = tab !== "own" && !(tab === "tonight" ? current.tonight.length : chosen);
  SHEETS[tab]();
  showCompany();
}

function openRecord({ locale, texts, view }) {
  setTexts(locale, texts);
  setBusy(false);
  current = view;
  chosen = null;
  recordBox.classList.toggle("curfew", view.isOn);
  if (view.own.house) recordBox.dataset.house = view.own.house;
  else delete recordBox.dataset.house;
  byId("state").textContent = t(view.isOn ? "state.on" : "state.off");
  byId("span").textContent = t("hours", view.hours);
  byId("tabs").hidden = !view.isCatcher;
  drawDial(view.hours, view.clock);
  byId("desk").hidden = false;
  playIntro(recordBox, "short");
  switchTab(view.isCatcher ? "tonight" : "own");
}

function takeSheet({ sheet, nearby }) {
  if (!current) return;
  setBusy(false);
  chosen = sheet;
  current = { ...current, nearby };
  switchTab("person");
}

function closeRecord() {
  current = null;
  chosen = null;
  setBusy(false);
  stopDial();
  byId("desk").hidden = true;
}

for (const button of byId("tabs").children) button.addEventListener("click", () => switchTab(button.dataset.tab));
byId("close").addEventListener("click", () => dispatch("close", {}));
window.addEventListener("keydown", (event) => {
  if (current && event.key === "Escape") dispatch("close", {});
});

fromGame("rw-curfew:open", openRecord);
fromGame("rw-curfew:sheet", takeSheet);
fromGame("rw-curfew:close", closeRecord);
toGame("ready", {});
