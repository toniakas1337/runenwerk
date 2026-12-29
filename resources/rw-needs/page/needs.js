// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const RING = 230;
const RUNE_TRACK = 197;
const RUNE_COUNT = 30;
const RUNE_SCALE = 0.7;
const RED_MS = 1100;
const KINDS = ["hunger", "thirst"];
const LOW_FLAGS = { hunger: "hungry", thirst: "thirsty" };
const EMBER = "--rw-ember-rgb";
const DRINK = "drink";

const device = byId("device");
const spread = byId("spread");
let state = null;
let intro = "long";
let redTimer = 0;

function replay(el, className) {
  el.classList.remove(className);
  void el.offsetWidth;
  el.classList.add(className);
}

function lockButtons(wanted) {
  for (const button of document.querySelectorAll(".wing .button")) button.disabled = wanted;
}

function ask(data) {
  lockButtons(true);
  if (inGame) toGame("request", data);
  else playPreview("request", data);
}

function buildAction(label, data, className = "button quiet") {
  const button = build("button", className, label);
  button.type = "button";
  button.addEventListener("click", () => ask(data));
  return button;
}

function buildFare(title, remark) {
  const fare = build("span", "fare");
  fare.append(build("strong", "", title), build("span", "remark", remark));
  return fare;
}

function buildProvision(row) {
  const line = build("li");
  const label = t(row.kind === DRINK ? "provisions.drink" : "provisions.eat");
  line.append(build("span", "fare", row.name), build("em", "", `×${row.count}`), build("i", "leader"), buildAction(label, { action: "eat", item: row.id }));
  return line;
}

function buildOffer(offer) {
  const line = build("li");
  const price = offer.price > 0 ? plural("table.inn.price", offer.price) : t("table.inn.free");
  line.title = offer.text || "";
  line.append(buildFare(offer.name, price), build("i", "leader"), buildAction(t("table.inn.order"), { action: "order", item: offer.id, pack: false }));
  if (offer.canPack) line.append(buildAction(t("table.inn.pack"), { action: "order", item: offer.id, pack: true }));
  return line;
}

function buildTable(table) {
  const line = build("li");
  const remark = `${t(`staff.kinds.${table.kind}`)} · ${table.area}`;
  line.append(buildFare(table.name, remark), build("i", "leader"), buildAction(t("staff.remove"), { action: "table-remove", name: table.name }));
  return line;
}

function describeStaff(tables) {
  return {
    title: t("staff.title"),
    text: tables.length ? t("staff.hint") : `${t("staff.hint")} ${t("staff.empty")}`,
    buttons: [
      buildAction(t("staff.setHall"), { action: "table-set", kind: "hall" }),
      buildAction(t("staff.setInn"), { action: "table-set", kind: "inn" }),
    ],
    rows: tables.map(buildTable),
  };
}

function describeBoard(data) {
  if (data.staff) return describeStaff(data.staff.tables);
  if (data.table?.kind === "hall") {
    return {
      title: t("table.hall.title"),
      text: t(data.table.isMeal ? "table.hall.feast" : "table.hall.snack"),
      buttons: [buildAction(t("table.hall.help"), { action: "help" }, "button")],
      rows: [],
    };
  }
  if (data.table?.kind === "inn") {
    return { title: t("table.inn.title"), text: t("table.inn.hint"), buttons: [], rows: data.table.offers.map(buildOffer) };
  }
  return { title: t("table.none.title"), text: t("table.none.text"), buttons: [], rows: [] };
}

function drawBoard(data) {
  const board = describeBoard(data);
  byId("board-title").textContent = board.title;
  byId("board-text").textContent = board.text;
  byId("board-buttons").replaceChildren(...board.buttons);
  byId("offers").replaceChildren(...board.rows);
}

function wordOf(kind, data) {
  if (data[LOW_FLAGS[kind]]) return t(`${kind}.low`);
  return t(data[kind] >= data.fedFrom ? `${kind}.fed` : `${kind}.fine`);
}

function drawGauge(kind, data, before) {
  const gauge = byId(`gauge-${kind}`);
  const vessel = gauge.querySelector("svg");
  fillVessel(vessel, data[kind]);
  gauge.classList.toggle("low", data[LOW_FLAGS[kind]] === true);
  gauge.classList.toggle("brimming", data[kind] >= data.fedFrom);
  byId(`word-${kind}`).textContent = wordOf(kind, data);
  if (!before || data[kind] <= before[kind]) return;
  replay(gauge, "filling");
  sparkBurst(...centerOf(vessel), { count: 26, force: 1.6 });
}

function describeState(data) {
  if (data.state === "low") return t("state.low");
  if (data.state !== "fed") return t("state.normal");
  return data.bonusMinutes > 0 ? plural("state.feast", data.bonusMinutes) : t("state.fed");
}

function describeMeal(meals) {
  if (meals?.running) return t("meal.running", { meal: meals.running.name, time: meals.running.time });
  return meals?.next ? t("meal.next", { meal: meals.next.name, time: meals.next.time }) : "";
}

function render(data, before) {
  state = data;
  for (const kind of KINDS) drawGauge(kind, data, before);
  byId("state-line").textContent = describeState(data);
  byId("meal-line").textContent = describeMeal(data.meals);
  byId("provisions").replaceChildren(...(data.provisions || []).map(buildProvision));
  byId("pantry-empty").hidden = (data.provisions || []).length > 0;
  byId("cash").hidden = data.cash == null;
  byId("cash").textContent = data.cash == null ? "" : plural("cash", data.cash);
  drawBoard(data);
}

function openWindow(data) {
  setTexts(data.locale, data.texts);
  byId("hall").hidden = false;
  render(data, null);
  playIntro(device, intro);
  replay(spread, "arrived");
  sparkBurst(...centerOf(device), intro === "long" ? { count: 30, force: 1.9 } : { count: 12, force: 1.2 });
  intro = "short";
}

function applyState(data) {
  render(data, state);
  if (data.message) showToast("success", data.message);
}

function fail(data) {
  lockButtons(false);
  replay(device, "invalid");
  window.clearTimeout(redTimer);
  redTimer = window.setTimeout(() => device.classList.remove("invalid"), RED_MS);
  sparkBurst(...centerOf(device), { count: 20, force: 1.8, color: EMBER });
  showToast("error", data.message || t("errors.failed"));
}

function closeWindow() {
  window.clearTimeout(redTimer);
  device.classList.remove("open", "invalid");
  spread.classList.remove("arrived");
  clearSparks();
  byId("hall").hidden = true;
  if (inGame) toGame("close");
  else playPreview("close");
}

byId("limbus").append(rim(RING));
byId("rune-ring").firstElementChild.append(runeWreath(RUNE_TRACK, RUNE_COUNT, RUNE_SCALE));
for (const kind of KINDS) drawVessel(byId(`gauge-${kind}`).querySelector("svg"), kind);

byId("close").addEventListener("click", closeWindow);
window.addEventListener("keydown", (event) => {
  if (event.key !== "Escape" || byId("hall").hidden) return;
  event.preventDefault();
  closeWindow();
});

fromGame("rw-needs:open", openWindow);
fromGame("rw-needs:state", applyState);
fromGame("rw-needs:error", fail);

loadFonts();
toGame("ready");
