// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const EVENTS = "rw-alchemy";
const CAULDRON = "cauldron";
const SMOKE = "120,130,120";
const GATHER_RING = 116;
const TAB_RUNES = { ingredients: 5, recipes: 6, potions: 8, places: 9, buy: 7, sell: 8, stock: 5, mine: 3 };

let state = null;
let chosen = "";
let intro = "long";
let isWaiting = false;
let stopGather = () => {};

function listTabs(data) {
  if (data.mode === "shelf") return data.maySell || data.goods.some((entry) => entry.isMine) ? ["buy", "stock", "sell", "mine"] : ["buy", "sell"];
  return ["ingredients", "recipes", "potions", ...(data.isStaff ? ["places"] : [])];
}

function readTabs(data) {
  if (data.mode !== CAULDRON) return listTabs(data).map((id) => ({ id, name: t(`tabs.${id}`), rune: TAB_RUNES[id] }));
  return data.recipes.map((recipe, index) => ({ id: recipe.id, name: recipe.name, rune: index * 5 + 2, color: recipe.color, isDim: !recipe.isKnown }));
}

function showSides(data) {
  setSide("left", { label: t("side.cash"), value: data.cash.toLocaleString(textCode), note: plural("side.cashNote", data.cash) });
  setSide("right", {
    label: t(data.mode === "shelf" ? "side.sold" : "side.gathered"),
    value: data.today.toLocaleString(textCode),
    note: t("side.ofDay", { max: data.perDay.toLocaleString(textCode) }),
  });
}

function showCauldron() {
  const { brew, recipes } = state;
  if (brew) showBrew(brew);
  else showRecipe(recipes.find(({ id }) => id === chosen));
}

function choose(id) {
  if (stir) return;
  chosen = id;
  pointAt(id);
  if (state.mode === CAULDRON) showCauldron();
  else showPanel(id, state);
}

function render(data) {
  state = data;
  const isCauldron = data.mode === CAULDRON;
  const tabs = readTabs(data);
  isWaiting = false;
  byId("cauldron").hidden = !isCauldron;
  byId("panel").hidden = isCauldron;
  byId("footer-hint").textContent = t("hint");
  setStations(tabs, choose);
  if (!isCauldron) {
    stopClock();
    showSides(data);
  }
  const wanted = isCauldron && data.brew ? data.brew.recipe : chosen;
  const tab = tabs.find(({ id }) => id === wanted) ?? tabs[0];
  if (tab) choose(tab.id);
  else showRecipe(null);
}

function openWorkshop(data) {
  setTexts(data.locale, data.texts);
  endGather();
  stopStirring();
  chosen = "";
  byId("workshop").hidden = false;
  render(data);
  playIntro(device, intro);
  sparkBurst(...centerOf(device), intro === "long" ? { count: 34, force: 2 } : { count: 12, force: 1.2 });
  intro = "short";
}

function takeState(data) {
  if (stir) return;
  render(data);
  if (!data.text) return;
  showToast("success", data.text);
  sparkBurst(...centerOf(device), { count: 40, force: 2.2 });
}

function fail(data) {
  isWaiting = false;
  shudder();
  showToast("error", data.text);
}

function smoke(data) {
  stopStirring();
  sparkBurst(...centerOf(device), { count: 90, force: 2.6, color: SMOKE });
  fail(data);
}

function order(data) {
  if (isWaiting) return;
  isWaiting = true;
  if (inGame) toGame("do", data);
  else playPreview(data);
}

function beginStir(data) {
  isWaiting = false;
  startStirring(data, state.recipes.find(({ id }) => id === data.recipe), (result) => order({ action: "finish", ...result }));
}

function closeWorkshop() {
  stopStirring();
  stopClock();
  calm();
  byId("workshop").hidden = true;
  toGame("close");
}

function endGather() {
  stopGather();
  byId("gather").hidden = true;
}

function showGather(data) {
  setTexts(data.locale, data.texts);
  endGather();
  byId("workshop").hidden = true;
  const progress = shape("path", { class: "progress", d: "" });
  byId("gather").querySelector("svg").replaceChildren(rim(GATHER_RING), progress);
  byId("gather-name").textContent = data.name;
  byId("gather").hidden = false;
  playIntro(byId("gather"), "short");
  const start = performance.now();
  const timer = window.setInterval(() => {
    const share = Math.min(1, (performance.now() - start) / data.duration);
    progress.setAttribute("d", arcPath(GATHER_RING, 0, Math.max(0.1, share * FULL_ARC)));
  }, 33);
  stopGather = () => window.clearInterval(timer);
}

panel.onOrder = order;
byId("stir").addEventListener("click", (event) => {
  event.stopPropagation();
  order({ action: "start", recipe: chosen });
});
byId("collect").addEventListener("click", () => order({ action: "collect" }));
byId("close").addEventListener("click", closeWorkshop);
device.addEventListener("pointerdown", (event) => {
  if (!event.target.closest("#footer")) press();
});
window.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    event.preventDefault();
    closeWorkshop();
  } else if (event.code === "Space" && stir) {
    event.preventDefault();
    if (!event.repeat) press();
  }
});

fromGame(`${EVENTS}:open`, openWorkshop);
fromGame(`${EVENTS}:state`, takeState);
fromGame(`${EVENTS}:error`, fail);
fromGame(`${EVENTS}:stir`, beginStir);
fromGame(`${EVENTS}:spoiled`, smoke);
fromGame(`${EVENTS}:gather`, showGather);
fromGame(`${EVENTS}:gathered`, endGather);

loadFonts();
toGame("ready");
