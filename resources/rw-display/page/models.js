// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const EVENTS = "rw-display";
const SPREAD = "models";
const SOURCES = ["catalogue", "near", "path"];
const ROWS_MAX = 80;
const PATH = /^\/Game\/[\w/-]+\.\w+$/;
const PATH_MAX = 300;
const SCALE = { min: 0.01, max: 20, factor: 1.1 };
const TURN = { max: 180, step: 15 };
const LIFT = { max: 100, step: 1 };
const HOLD_MS = 380;
const REPEAT_MS = 90;

const book = byId("book");
const goodsSearch = byId("goods-search");
const pickSearch = byId("pick-search");

let groups = [];
let chosen = "";
let draft = null;
let notice = "";
let isShown = false;
let canShow = true;
let isPicking = false;
let source = SOURCES[0];
let catalogue = null;
let near = null;
let ticket = 0;
let holdTimer = 0;

function send(data) {
  if (inGame) toGame("do", data);
  else playPreview(data);
}

function put(id, text) {
  byId(id).textContent = text;
  byId(id).hidden = !text;
}

function nameOf(path) {
  return path.split(".").pop().replace(/^SM_|^SK_/, "").replace(/_/g, " ");
}

function chosenGood() {
  return groups.flatMap(({ goods }) => goods).find(({ id }) => id === chosen) ?? null;
}

function round3(value) {
  return Math.round(value * 1000) / 1000;
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function matches(text, search) {
  const words = search.toLowerCase().split(/\s+/).filter(Boolean);
  return words.every((word) => text.toLowerCase().includes(word));
}

function showSample() {
  if (!draft) return;
  ticket += 1;
  if (canShow) send({ action: "show", ticket, model: draft });
}

function takeShown({ ticket: answered, isShown: works, scale, lift }) {
  if (answered !== ticket || !draft) return;
  isShown = works;
  notice = works ? "" : t("models.notShown");
  if (works && draft.scale === undefined) draft = { ...draft, scale: clamp(round3(scale), SCALE.min, SCALE.max), lift: clamp(Math.round(lift), -LIFT.max, LIFT.max) };
  renderGood();
}

function chooseGood(id) {
  chosen = id;
  const good = chosenGood();
  draft = good?.model ? { turn: 0, lift: 0, ...good.model } : null;
  isShown = false;
  notice = "";
  render();
  showSample();
}

function tryPath(path) {
  if (!PATH.test(path) || path.length > PATH_MAX) {
    showToast("error", t("models.pathBad"));
    return;
  }
  draft = { path, turn: 0, lift: 0 };
  isShown = false;
  render();
  showSample();
}

function changeDraft(changes) {
  draft = { ...draft, ...changes };
  renderGood();
  showSample();
}

const DIALS = [
  { name: "size", read: () => t("models.percent", { amount: Math.round((draft.scale ?? 1) * 100) }), turn: (way) => ({ scale: clamp(round3((draft.scale ?? 1) * SCALE.factor ** way), SCALE.min, SCALE.max) }) },
  { name: "turn", read: () => t("models.degrees", { amount: draft.turn }), turn: (way) => ({ turn: ((draft.turn + way * TURN.step + TURN.max * 3) % (TURN.max * 2)) - TURN.max }) },
  { name: "lift", read: () => t("models.centimetres", { amount: draft.lift }), turn: (way) => ({ lift: clamp(draft.lift + way * LIFT.step, -LIFT.max, LIFT.max) }) },
];

function hold(run) {
  release();
  run();
  const repeat = () => {
    run();
    holdTimer = setTimeout(repeat, REPEAT_MS);
  };
  holdTimer = setTimeout(repeat, HOLD_MS);
}

function release() {
  clearTimeout(holdTimer);
}

function buildStep(dial, way) {
  const button = build("button", "amount-step", way < 0 ? "−" : "+");
  button.type = "button";
  button.setAttribute("aria-label", t(way < 0 ? "models.smaller" : "models.bigger", { name: t(`models.${dial.name}`) }));
  const run = () => draft && changeDraft(dial.turn(way));
  button.addEventListener("pointerdown", () => hold(run));
  button.addEventListener("click", (event) => event.detail === 0 && run());
  return button;
}

function buildDials() {
  byId("dials").replaceChildren(...DIALS.map((dial) => {
    const row = build("div", "dial-row");
    const value = build("output");
    value.id = `dial-${dial.name}`;
    row.append(build("span", "caption", t(`models.${dial.name}`)), buildStep(dial, -1), value, buildStep(dial, 1));
    return row;
  }));
}

function renderGood() {
  const good = chosenGood();
  put("good-name", good?.name ?? t("models.goods"));
  put("good-origin", good ? t(`models.origins.${good.origin}`) : "");
  put("model-name", draft ? nameOf(draft.path) : "");
  const hint = !good ? t("models.choose") : !draft ? t("models.none") : canShow ? notice : t("models.noRoom");
  put("good-hint", hint);
  byId("dials").hidden = !draft;
  if (draft) for (const dial of DIALS) byId(`dial-${dial.name}`).textContent = dial.read();
  byId("save").hidden = !draft;
  byId("save").disabled = !isShown;
  byId("change").hidden = !good || isPicking;
  byId("reset").hidden = good?.origin !== "own";
}

function renderGoods() {
  const rows = groups.flatMap(({ name, goods }) => {
    const hits = goods.filter((good) => matches(`${good.name} ${name}`, goodsSearch.value));
    if (!hits.length) return [];
    const entries = hits.map((good) => buildEntry({ id: `good-${good.id}`, name: good.name, remark: t(`models.origins.${good.origin}`), isCurrent: good.id === chosen }, () => chooseGood(good.id)));
    return [build("h3", "page-sub", name), ...entries];
  });
  refill(byId("goods-list"), rows.length ? rows : [build("p", "page-empty", t("models.noGoods"))]);
}

function describeNear({ path, metres }) {
  return { path, remark: metres === null ? t("models.aimed") : plural("models.metres", metres) };
}

function candidates() {
  if (source === "near") return near?.map(describeNear) ?? null;
  return catalogue?.filter((path) => matches(nameOf(path), pickSearch.value)).map((path) => ({ path })) ?? null;
}

function hintFor(rows) {
  if (source === "path") return t("models.pathHint");
  if (rows === null) return source === "near" ? "" : t("models.reading");
  if (!rows.length) return t(source === "near" ? "models.nearNothing" : "models.nothing");
  if (source === "near") return t("models.nearHint");
  return pickSearch.value ? plural("models.found", rows.length) : t("models.findHint");
}

function renderPick() {
  const isPath = source === "path";
  const rows = isPath ? [] : candidates();
  byId("sources").replaceChildren(...SOURCES.map((id) => {
    const button = buildSlipButton("button quiet", t(`models.sources.${id}`), () => chooseSource(id));
    button.setAttribute("aria-pressed", String(id === source));
    return button;
  }));
  byId("pick-field").hidden = source === "near";
  pickSearch.placeholder = t(isPath ? "models.pathLabel" : "models.find");
  pickSearch.setAttribute("aria-label", pickSearch.placeholder);
  byId("pick-try").hidden = !isPath;
  put("pick-hint", hintFor(rows));
  const entries = (rows ?? []).slice(0, ROWS_MAX).map(({ path, remark }) => buildEntry({ id: path, name: nameOf(path), remark, isCurrent: path === draft?.path }, () => tryPath(path)));
  refill(byId("pick-list"), entries);
}

function chooseSource(id) {
  source = id;
  pickSearch.value = "";
  if (id === "catalogue" && !catalogue) send({ action: "catalogue" });
  if (id === "near" && !near) send({ action: "nearby" });
  renderPick();
}

function setPicking(wanted) {
  isPicking = wanted;
  if (wanted) chooseSource(source);
  render();
}

function render() {
  byId("goods-pane").hidden = isPicking;
  byId("pick-pane").hidden = !isPicking;
  if (isPicking) renderPick();
  else renderGoods();
  renderGood();
}

function openBook({ locale, texts, view, canShow: hasRoom }) {
  setTexts(locale, texts);
  groups = view.groups;
  canShow = hasRoom !== false;
  near = null;
  isPicking = false;
  chosen = "";
  draft = null;
  setBookBusy(book, false);
  setBookSlim(book, true);
  buildDials();
  restBook(book);
  byId("study").hidden = false;
  render();
  showBookmarks(book, []);
  showSpread(book, SPREAD);
  playIntro(book, "short");
}

function takeState({ view, text, error }) {
  if (byId("study").hidden) return;
  groups = view.groups;
  if (text) {
    isPicking = false;
    const good = chosenGood();
    draft = good?.model ? { turn: 0, lift: 0, ...good.model } : null;
    showToast("success", text);
    showSample();
  }
  if (error) {
    refuseOnBook(book);
    showToast("error", error);
  }
  render();
}

function settle({ text }) {
  setBookBusy(book, false);
  if (text) showToast("error", text);
}

function hide() {
  release();
  restBook(book);
  clearSparks();
  byId("study").hidden = true;
}

function leave() {
  hide();
  toGame("close");
}

function submit(data) {
  if (isBookBusy(book)) return;
  setBookBusy(book, true);
  send(data);
}

setUpBook(book, { sections: [{ id: SPREAD, rune: 4, text: "models.title" }], label: "models.title", onChoose: () => {} });
goodsSearch.addEventListener("input", renderGoods);
pickSearch.addEventListener("input", () => source === "catalogue" && renderPick());
pickSearch.addEventListener("keydown", (event) => event.key === "Enter" && source === "path" && tryPath(pickSearch.value.trim()));
byId("pick-try").addEventListener("click", () => tryPath(pickSearch.value.trim()));
byId("pick-back").addEventListener("click", () => setPicking(false));
byId("change").addEventListener("click", () => setPicking(true));
byId("save").addEventListener("click", () => submit({ action: "save", id: chosen, model: draft }));
byId("reset").addEventListener("click", () => submit({ action: "reset", id: chosen }));
byId("leave").addEventListener("click", leave);
walkByArrows(byId("goods-list"), ".entry");
walkByArrows(byId("pick-list"), ".entry");
window.addEventListener("pointerup", release);
window.addEventListener("keydown", (event) => {
  if (event.key !== "Escape" || byId("study").hidden) return;
  event.preventDefault();
  if (isPicking) setPicking(false);
  else leave();
});

fromGame(`${EVENTS}:open`, openBook);
fromGame(`${EVENTS}:state`, takeState);
fromGame(`${EVENTS}:settled`, settle);
fromGame(`${EVENTS}:shown`, takeShown);
fromGame(`${EVENTS}:nearby`, ({ found }) => {
  near = found;
  if (isPicking) renderPick();
});
fromGame(`${EVENTS}:found`, ({ paths }) => {
  catalogue = paths;
  if (isPicking) renderPick();
});
fromGame(`${EVENTS}:close`, hide);

loadFonts();
toGame("ready");
