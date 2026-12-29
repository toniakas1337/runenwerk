// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const EVENTS = "rw-display";
const POINT_MS = 45;
const WHEEL_MS = 110;
const TYPING_MS = 900;
const SPOKEN_MS = 4200;
const COINS_MAX = 7;
const COIN_MS = 620;
const COIN_GAP_MS = 70;
const RUNE_COUNT = 9;
const WORDS_EDGE = 0.19;
const WORDS_TOP_MAX = 0.637;
const THREAD_GAP = 16;
const DUSK_ABOVE = 135;
const WREATH_WIDTH = 1.12;
const ARROWS = { back: "M11 3L4 12L11 21", forward: "M5 3L12 12L5 21" };
const COIN_RUNE = "M16 8V14M16 20V25M11 17L16 12L21 17L16 22Z";
const GREEN = "--rw-green-rgb";

const stage = byId("stage");
const input = byId("field-input");

let shown = null;
let anchor = null;
let typed = {};
let digits = "";
let digitsAt = 0;
let pointedAt = 0;
let wheeledAt = 0;
let spokenTimer = 0;
let isSpeaking = false;

function order(action, data = {}) {
  if (inGame) toGame("do", { action, ...data });
  else playPreview({ action, ...data });
}

function put(id, text) {
  byId(id).textContent = text;
  byId(id).hidden = !text;
}

function coins(count) {
  return plural("stage.coins", count, { amount: count.toLocaleString(textCode) });
}

function buildCoin(className) {
  return shape("svg", { class: className, viewBox: "0 0 32 32", "aria-hidden": "true" }, [
    shape("circle", { class: "edge", cx: 16, cy: 16, r: 15 }),
    shape("circle", { class: "face", cx: 16, cy: 16, r: 12.6 }),
    shape("path", { class: "sign", d: COIN_RUNE }),
  ]);
}

function buildArrow(name) {
  return shape("svg", { viewBox: "0 0 16 24", "aria-hidden": "true" }, [shape("path", { d: ARROWS[name] })]);
}

function say(text, kind, lasts = true) {
  clearTimeout(spokenTimer);
  isSpeaking = lasts && Boolean(text);
  put("spoken", text);
  byId("spoken").className = kind;
  if (isSpeaking) spokenTimer = setTimeout(hush, SPOKEN_MS);
}

function hush() {
  isSpeaking = false;
  if (shown?.good) saySituation(shown.good);
}

function situationOf(good) {
  if (good.confirm) return [good.confirm, "bad"];
  if (good.state === "blocked") return [good.reason, "bad"];
  if (good.state === "soldOut") return [t("stage.soldOut"), ""];
  if (good.state === "short") return [plural("stage.missing", good.missing, { amount: good.missing.toLocaleString(textCode) }), "bad"];
  if (good.from === "account") return [t("stage.fromAccount"), ""];
  return [good.note, ""];
}

function saySituation(good) {
  const [text, kind] = situationOf(good);
  say(text, kind, false);
}

function priceLine({ price, amount, total, stock, isPayout, state }) {
  const left = stock > 0 ? plural("stage.left", stock, { amount: stock }) : "";
  if (isPayout) return t("stage.payout", { coins: coins(price) });
  const cost = !price ? t("stage.free") : amount > 1 ? t("stage.total", { amount, coins: coins(total) }) : coins(price);
  return [state === "soldOut" ? "" : cost, left].filter(Boolean).join("  ·  ");
}

function showLook(look) {
  byId("look").hidden = !look;
  if (look) byId("look-count").textContent = t("stage.look", { number: look.number, count: look.count });
}

function showWays(ways) {
  byId("ways").hidden = !ways.length;
  byId("ways").replaceChildren(...ways.map(({ id, name, isCurrent }) => {
    const button = build("button", "", name);
    button.type = "button";
    button.setAttribute("aria-pressed", String(isCurrent));
    button.addEventListener("click", () => order("way", { id }));
    return button;
  }));
}

function showField(id, field) {
  byId("field").hidden = !field;
  if (!field) {
    input.blur();
    return;
  }
  const value = typed[id] ?? field.suggestion ?? "";
  byId("field-label").textContent = field.label;
  input.maxLength = field.max;
  if (input.value !== value) input.value = value;
}

function showAmount({ amount, most, state }) {
  byId("amount").hidden = most < 2 || state === "blocked" || state === "soldOut";
  byId("amount-count").textContent = plural("stage.pieces", amount, { amount });
  byId("less").disabled = amount <= 1;
  byId("more").disabled = amount >= most;
}

function showGood(good, isFresh) {
  put("name", good.name);
  put("price", priceLine(good));
  put("text", good.text);
  if (isFresh || !isSpeaking) saySituation(good);
  showLook(good.look);
  showWays(good.state === "blocked" ? [] : good.ways);
  showField(good.id, good.field);
  showAmount(good);
  byId("act").hidden = good.state !== "ready";
  byId("act").textContent = good.confirm ? t("stage.sure") : good.action || t(good.price ? "stage.buy" : "stage.take");
  byId("act").disabled = shown.isBusy;
  byId("wreath").classList.toggle("dim", good.state !== "ready");
  if (!isFresh) return;
  byId("words").classList.remove("fresh");
  void byId("words").offsetWidth;
  byId("words").classList.add("fresh");
}

function showPurse({ cash, balance }) {
  const hasPurse = Number.isFinite(cash);
  byId("cash").hidden = !hasPurse;
  if (hasPurse) byId("cash").replaceChildren(build("span", "", t("stage.pouch", { coins: coins(cash) })), buildCoin("coin"));
  put("balance", Number.isFinite(balance) ? t("stage.account", { coins: coins(balance) }) : "");
}

function buildKey(key, text) {
  const hint = build("span");
  hint.append(build("b", "", t(`stage.keys.${key}`)), text);
  return hint;
}

function showKeys({ good, pages }) {
  const hints = [["move", t("stage.hints.move")], ["buy", good?.action || t("stage.hints.buy")]];
  if (good?.most > 1) hints.push(["amount", t("stage.hints.amount")]);
  if (good?.look) hints.push(["look", t("stage.hints.look")]);
  if (good?.ways.length) hints.push(["way", t("stage.hints.way")]);
  if (pages > 1) hints.push(["page", t("stage.hints.page")]);
  byId("keys").replaceChildren(...[...hints, ["leave", t("stage.hints.leave")]].map(([key, text]) => buildKey(key, text)));
}

function showExtras(extras) {
  byId("extras").hidden = !extras.length;
  byId("extras").replaceChildren(...extras.map(({ id, name }) => {
    const button = build("button", "button quiet", name);
    button.type = "button";
    button.addEventListener("click", () => order("extra", { id }));
    return button;
  }));
}

function show(view) {
  const isFresh = view.good?.id !== shown?.good?.id;
  shown = view;
  put("title", view.title);
  put("subtitle", view.subtitle);
  put("page-count", view.pages > 1 ? t("stage.pages", { page: view.page, pages: view.pages }) : "");
  byId("page-back").hidden = view.pages < 2;
  byId("page-forward").hidden = view.pages < 2;
  showPurse(view.money);
  showExtras(view.extras);
  showKeys(view);
  byId("words").hidden = !view.good;
  if (view.good) showGood(view.good, isFresh);
}

function place(next) {
  anchor = next;
  const { innerWidth: width, innerHeight: height } = window;
  const x = Math.max(WORDS_EDGE, Math.min(1 - WORDS_EDGE, next.x)) * width;
  const top = Math.min(WORDS_TOP_MAX, next.y + 0.035) * height;
  const ringY = next.ringY * height;
  const itemX = next.itemX * width;
  const from = { x: itemX, y: ringY + THREAD_GAP };
  const to = { x, y: top - 4 };
  const length = Math.max(0, Math.hypot(to.x - from.x, to.y - from.y));
  const lean = (Math.atan2(from.x - to.x, to.y - from.y) * 180) / Math.PI;
  const radius = Math.max(12, (ringY - next.itemY * height) * WREATH_WIDTH);
  Object.assign(byId("words").style, { left: `${x}px`, top: `${top}px` });
  byId("dusk").style.top = `${top - DUSK_ABOVE * unit()}px`;
  Object.assign(byId("thread").style, { left: `${from.x}px`, top: `${from.y}px`, height: `${length}px`, transform: `rotate(${lean}deg)`, transformOrigin: "50% 0" });
  byId("wreath").style.transform = `translate(${itemX}px, ${ringY}px) scale(1, .26) scale(${round(radius / (unit() * 100))})`;
}

function flyCoin(from, to, delay) {
  const coin = buildCoin("coin flying");
  const middle = { x: (from.x + to.x) / 2, y: Math.min(from.y, to.y) - 90 };
  document.body.append(coin);
  const flight = coin.animate(
    [
      { transform: `translate(${from.x}px, ${from.y}px) scale(1)`, opacity: 0 },
      { transform: `translate(${middle.x}px, ${middle.y}px) scale(1.1) rotateY(180deg)`, opacity: 1, offset: 0.45 },
      { transform: `translate(${to.x}px, ${to.y}px) scale(.35) rotateY(360deg)`, opacity: 0.9 },
    ],
    { duration: COIN_MS, delay, easing: "ease-in-out", fill: "backwards" },
  );
  flight.onfinish = () => {
    coin.remove();
    sparkBurst(to.x, to.y, { count: 5, force: 0.8 });
  };
}

function itemPoint() {
  return anchor ? { x: anchor.itemX * window.innerWidth, y: anchor.itemY * window.innerHeight } : null;
}

function celebrate({ text }) {
  say(text, "good");
  const to = itemPoint();
  if (!to) return;
  sparkBurst(to.x, to.y, { count: 34, force: 1.8, color: GREEN });
  if (isReducedMotion || byId("cash").hidden || !shown?.good?.price || shown.good.isPayout) return;
  const [x, y] = centerOf(byId("cash").querySelector(".coin"));
  const count = Math.max(2, Math.min(COINS_MAX, shown.good.price));
  for (let index = 0; index < count; index += 1) flyCoin({ x, y }, to, index * COIN_GAP_MS);
}

function refuse({ text }) {
  if (text) say(text, "bad");
  else if (shown?.good) saySituation(shown.good);
  const at = itemPoint();
  if (at) sparkBurst(at.x, at.y, { count: 16, force: 1, color: "--rw-ember-rgb" });
}

function readField() {
  const field = shown?.good?.field;
  if (!field) return "";
  const text = input.value.replace(/\s+/g, " ").trim();
  const length = [...text].length;
  if (length >= field.min && length <= field.max) return text;
  say(field.error, "bad");
  input.focus();
  return null;
}

function buy() {
  if (!shown?.good || shown.isBusy) return;
  const text = readField();
  if (text !== null) order("buy", { text });
}

function pressAt(event) {
  if (event.button !== 0 || !shown || event.target.closest("button, label")) return;
  input.blur();
  order("press", { x: event.clientX / window.innerWidth, y: event.clientY / window.innerHeight, text: input.value.trim() });
}

function pointAt(event) {
  const now = performance.now();
  if (!shown || now - pointedAt < POINT_MS || event.target.closest("button, label")) return;
  pointedAt = now;
  order("point", { x: event.clientX / window.innerWidth, y: event.clientY / window.innerHeight });
}

function rollWheel(event) {
  const now = performance.now();
  const by = Math.sign(event.deltaY || event.deltaX);
  if (!shown || !by || now - wheeledAt < WHEEL_MS) return;
  wheeledAt = now;
  if (event.shiftKey || event.ctrlKey) order("amount", { by: -by });
  else order("step", { by });
}

function typeDigit(digit) {
  const now = performance.now();
  digits = now - digitsAt > TYPING_MS ? digit : `${digits}${digit}`.slice(-2);
  digitsAt = now;
  if (Number(digits) > 0) order("amount", { to: Number(digits) });
}

const KEYS = {
  ArrowLeft: () => order("step", { by: -1 }),
  ArrowRight: () => order("step", { by: 1 }),
  a: () => order("step", { by: -1 }),
  d: () => order("step", { by: 1 }),
  ArrowUp: () => order("amount", { by: 1 }),
  ArrowDown: () => order("amount", { by: -1 }),
  "+": () => order("amount", { by: 1 }),
  "-": () => order("amount", { by: -1 }),
  q: () => order("look", { by: -1 }),
  e: () => order("look", { by: 1 }),
  Tab: () => order("way"),
  PageUp: () => order("turn", { by: -1 }),
  PageDown: () => order("turn", { by: 1 }),
};

function pressKey(event) {
  if (stage.hidden) return;
  if (event.target === input) {
    if (event.key === "Enter" && !event.repeat) buy();
    else if (event.key === "Escape" || event.key === "Tab") input.blur();
    else return;
    event.preventDefault();
    return;
  }
  const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
  if (event.key === "Escape") leave();
  else if (event.key === "Enter" && !event.repeat) buy();
  else if (/^\d$/.test(key)) typeDigit(key);
  else if (Object.hasOwn(KEYS, key)) KEYS[key]();
  else return;
  event.preventDefault();
}

function open() {
  shown = null;
  anchor = null;
  typed = {};
  stage.hidden = false;
  playIntro(stage, "long");
}

function hide() {
  clearSparks();
  clearTimeout(spokenTimer);
  isSpeaking = false;
  shown = null;
  input.blur();
  stage.hidden = true;
}

function leave() {
  hide();
  toGame("close");
}

function setUp() {
  byId("wreath").append(runeWreath(40, RUNE_COUNT, 0.8));
  byId("look-back").append(buildArrow("back"));
  byId("look-forward").append(buildArrow("forward"));
  byId("page-back").append(buildArrow("back"));
  byId("page-forward").append(buildArrow("forward"));
  byId("look-back").addEventListener("click", () => order("look", { by: -1 }));
  byId("look-forward").addEventListener("click", () => order("look", { by: 1 }));
  byId("page-back").addEventListener("click", () => order("turn", { by: -1 }));
  byId("page-forward").addEventListener("click", () => order("turn", { by: 1 }));
  byId("less").addEventListener("click", () => order("amount", { by: -1 }));
  byId("more").addEventListener("click", () => order("amount", { by: 1 }));
  byId("act").addEventListener("click", buy);
  input.addEventListener("input", () => {
    if (shown?.good) typed = { ...typed, [shown.good.id]: input.value };
  });
  stage.addEventListener("mousemove", pointAt);
  stage.addEventListener("mousedown", pressAt);
  stage.addEventListener("wheel", rollWheel, { passive: true });
  window.addEventListener("keydown", pressKey);
  window.addEventListener("resize", () => anchor && place(anchor));
}

setUp();
fromGame(`${EVENTS}:setup`, ({ locale, texts }) => setTexts(locale, texts));
fromGame(`${EVENTS}:open`, open);
fromGame(`${EVENTS}:show`, show);
fromGame(`${EVENTS}:anchor`, place);
fromGame(`${EVENTS}:bought`, celebrate);
fromGame(`${EVENTS}:refused`, refuse);
fromGame(`${EVENTS}:close`, hide);

loadFonts();
toGame("ready");
