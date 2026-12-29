// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const TYPING_MS = 350;
const GREEN_SPARKS = "--rw-green-rgb";
const TABLE_ROWS = 8;
const CONSENT_RUNE = 0;
const TRADE_RUNE = 3;

const steppers = new Map();
let bargain = null;
let settleTimer = 0;
let coinsTimer = 0;

function buildConsentSeal() {
  const edge = sealEdge();
  return shape("svg", { class: "consent-seal", viewBox: "-60 -60 120 120", "aria-hidden": "true" }, [
    shape("defs", {}, [buildTone("consent-tone", true, [[0, "var(--consent-light)"], [0.5, "var(--consent)"], [1, "var(--consent-deep)"]])]),
    shape("circle", { class: "consent-place", r: 46 }),
    shape("g", { class: "consent-wax" }, [
      shape("path", { d: edge, fill: "url(#consent-tone)" }),
      shape("circle", { class: "consent-ring", r: 40 }),
      shape("path", { class: "consent-sign", transform: "translate(-16 -22) scale(2)", d: RUNES[CONSENT_RUNE] }),
    ]),
  ]);
}

function lay(item, amount) {
  const row = steppers.get(item);
  if (!row) return;
  const wanted = Math.max(0, Math.min(row.held, amount));
  setStepper(row, wanted);
  order({ action: "put", item, amount: wanted }, `put:${item}`);
}

function setStepper(row, amount) {
  row.amount = amount;
  if (document.activeElement !== row.input) row.input.value = String(amount);
  row.less.disabled = amount === 0;
  row.more.disabled = amount >= row.held;
  row.el.classList.toggle("laid-out", amount > 0);
}

function buildStep(sign, key, item, step) {
  const button = build("button", "amount-step", sign);
  button.type = "button";
  button.addEventListener("click", () => {
    lay(item, steppers.get(item).amount + step);
  });
  button.dataset.tAriaLabel = key;
  button.setAttribute("aria-label", t(key));
  return button;
}

function buildStepper({ item, name }) {
  const el = build("li", "stock-row");
  const held = build("span", "remark");
  const input = build("input", "count");
  let timer = 0;
  const send = () => {
    window.clearTimeout(timer);
    timer = 0;
    lay(item, Number(input.value));
  };
  input.inputMode = "numeric";
  input.maxLength = 5;
  input.autocomplete = "off";
  input.setAttribute("aria-label", name);
  input.addEventListener("focus", () => input.select());
  input.addEventListener("input", () => {
    keepDigits(input);
    window.clearTimeout(timer);
    timer = window.setTimeout(send, TYPING_MS);
  });
  input.addEventListener("blur", () => {
    if (timer) send();
    input.value = String(steppers.get(item)?.amount ?? 0);
  });
  const row = { el, held: 0, amount: 0, input, note: held, less: buildStep("−", "trade.less", item, -1), more: buildStep("+", "trade.more", item, 1) };
  el.append(build("span", "stock-name", name), held, row.less, input, row.more);
  return row;
}

function showBag({ bag, me }) {
  const laid = new Map(me.goods.map(({ item, amount }) => [item, amount]));
  const isSame = steppers.size === bag.length && bag.every(({ item }) => steppers.has(item));
  if (!isSame) {
    steppers.clear();
    for (const row of bag) steppers.set(row.item, buildStepper(row));
    refill(byId("bag"), [...steppers.values()].map(({ el }) => el));
  }
  byId("bag-empty").hidden = bag.length > 0;
  for (const { item, amount } of bag) {
    const row = steppers.get(item);
    row.held = amount;
    row.note.textContent = t("held", { amount: count(amount) });
    setStepper(row, wished(`put:${item}`) ?? laid.get(item) ?? 0);
  }
}

function buildLaid({ name, amount }) {
  const row = build("li");
  row.append(build("span", "", name), build("em", "", count(amount)));
  return row;
}

function readSide({ goods, coins: amount }) {
  return JSON.stringify([goods, amount]);
}

function isBare({ goods, coins: amount }) {
  return !goods.length && !amount;
}

function showSide(id, side, before) {
  const page = byId(id);
  const list = page.querySelector(".laid");
  const free = Math.max(0, TABLE_ROWS - side.goods.length);
  page.classList.toggle("agreed", side.isConfirmed);
  page.querySelector(".mood strong").textContent = t(side.isConfirmed ? "trade.agreed" : "trade.thinking");
  if (before && readSide(before) === readSide(side) && before.isConfirmed === side.isConfirmed) return;
  list.replaceChildren(...side.goods.map(buildLaid), ...Array.from({ length: free }, () => build("li")));
  if (!before) return;
  if (readSide(before) !== readSide(side)) sparkBurst(...centerOf(list), { count: 16, force: 1.3 });
  if (side.isConfirmed && !before.isConfirmed) sparkBurst(...centerOf(page.querySelector(".consent-seal")), { count: 40, force: 2.4, color: GREEN_SPARKS });
}

function noteForMe({ me, other }) {
  if (me.isConfirmed) return t("trade.waitFor", { name: other.name });
  return t([me, other].every(isBare) ? "trade.start" : "trade.rule");
}

function noteForOther({ me, other }) {
  if (other.isConfirmed) return me.isConfirmed ? "" : t("trade.yourTurn");
  return isBare(other) ? t("trade.nothing") : "";
}

function showAgree(isSettled) {
  const { me, other } = bargain;
  const button = byId("agree");
  button.textContent = t(me.isConfirmed ? "trade.takeBack" : "trade.agree");
  button.classList.toggle("quiet", me.isConfirmed);
  button.disabled = !me.isConfirmed && ([me, other].every(isBare) || !isSettled);
  byId("deal-note").textContent = noteForMe(bargain);
  byId("other-note").textContent = noteForOther(bargain);
}

function showTrade(data) {
  const before = bargain;
  if (!before) steppers.clear();
  bargain = data;
  showSpread(book, "trade");
  byId("other-title").textContent = t("trade.otherGives", { name: data.other.name });
  byId("coins-label").textContent = t("trade.coins", { amount: count(data.cash) });
  byId("other-coins").textContent = count(data.other.coins);
  if (document.activeElement !== byId("coins")) byId("coins").value = String(wished("coins") ?? data.me.coins);
  showBag(data);
  showSide("mine", data.me, before?.me);
  showSide("theirs", data.other, before?.other);
  window.clearTimeout(settleTimer);
  showAgree(data.settleMs <= 0);
  if (data.settleMs > 0) settleTimer = window.setTimeout(() => showAgree(true), data.settleMs);
}

function leaveTrade() {
  window.clearTimeout(settleTimer);
  window.clearTimeout(coinsTimer);
  bargain = null;
  steppers.clear();
  book.classList.remove("sealed");
}

function finishTrade(text) {
  setBookBusy(book, false);
  for (const id of ["mine", "theirs"]) byId(id).classList.add("agreed");
  book.classList.add("sealed");
  byId("coins-label").textContent = t("columns.coins");
  for (const id of ["deal-note", "other-note"]) byId(id).textContent = "";
  sealBurst(book, { count: 140, force: 3.4 });
  showToast("success", text);
}

function sendCoins() {
  const input = byId("coins");
  const amount = Math.min(Number(input.value) || 0, bargain.cash, bargain.maxCoins);
  if (String(amount) !== input.value) input.value = String(amount);
  if (amount !== bargain.me.coins) order({ action: "coins", amount }, "coins");
}

for (const consent of document.querySelectorAll(".consent")) consent.prepend(buildConsentSeal());
byId("theirs").querySelector(".given").after(buildPageSigil(TRADE_RUNE));
byId("coins").addEventListener("focus", (event) => event.target.select());
byId("coins").addEventListener("input", (event) => {
  keepDigits(event.target);
  window.clearTimeout(coinsTimer);
  coinsTimer = window.setTimeout(() => bargain && event.target.value !== "" && sendCoins(), TYPING_MS);
});
byId("coins").addEventListener("blur", () => bargain && sendCoins());
byId("agree").addEventListener("click", () => order({ action: "confirm", revision: bargain.revision, isConfirmed: !bargain.me.isConfirmed }));
