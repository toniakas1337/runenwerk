// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const AMOUNT = /^[1-9]\d{0,6}$/;
const NUMBER = /^HMP-[0-9A-Z]{1,13}$/;
const TIME = { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" };
const QUESTION_SLOTS = /(\{coins\}|\{number\})/;
const HISTORY = "history";
const COUNT_MS = 900;
const BALANCE_DIGITS = 5.5;
const CASH_DIGITS = 4.4;
const LEAF_ROWS = 5;
const STAR_STEP = 84;
const LEAF_KEYS = { ArrowLeft: -1, ArrowRight: 1 };

const sections = [...document.querySelectorAll("#content [data-tab]")];
const fields = [...document.querySelectorAll("#content input")];
let state = { balance: 0, cash: 0 };
let order = null;
let intro = "long";
let counters = [];

function formatAmount(amount) {
  return amount.toLocaleString(textCode);
}

function coins(amount) {
  return plural("coins", amount, { amount: formatAmount(amount) });
}

function countTo(el, from, to, room) {
  const [low, high] = from < to ? [from, to] : [to, from];
  setVars(el, { scale: round(Math.min(1, room / String(high).length)) });
  return glide(from, to, from === to ? 0 : COUNT_MS, (value) => {
    el.textContent = formatAmount(Math.round(Math.min(high, Math.max(low, value))));
  }, () => {
    if (from !== to) replay(el, "pulses");
  });
}

function stopCounters() {
  for (const stopCounter of counters) stopCounter();
}

function lockButtons(wanted) {
  for (const button of document.querySelectorAll("#content .button")) button.disabled = wanted;
}

function clearFields() {
  for (const field of fields) field.value = "";
}

function focusFirst() {
  const shown = sections.find((section) => !section.hidden);
  const target = [...shown.querySelectorAll("input, #confirm-yes")].find((el) => el.offsetParent);
  if (target) target.focus();
}

function complain(text, field) {
  for (const line of document.querySelectorAll("#content .input-error")) line.textContent = text;
  for (const input of document.querySelectorAll("#content .input")) input.classList.toggle("invalid", input.contains(field || null));
  if (!field) return;
  shudder();
  field.focus();
}

function buildQuestion(recipient) {
  return t("confirm.text").split(QUESTION_SLOTS).filter(Boolean).map((part) => {
    if (part === "{coins}") return build("b", "", coins(order.amount));
    if (part === "{number}") return build("span", "", t("confirm.number", { number: order.number }));
    return fillText(part, { recipient });
  });
}

function showConfirm(data) {
  order = data ? { number: String(data.number), amount: Number(data.amount), memo: String(data.memo || "") } : null;
  byId("order").hidden = Boolean(order);
  byId("confirm").hidden = !order;
  if (order) {
    byId("confirm-text").replaceChildren(...buildQuestion(data.recipient));
    byId("confirm-memo").textContent = order.memo ? t("confirm.memo", { memo: order.memo }) : "";
  }
  focusFirst();
}

function turnTo(id) {
  for (const section of sections) section.hidden = section.dataset.tab !== id;
  device.dataset.tab = id;
  pointAt(id);
  complain("");
  showConfirm(null);
}

function describe(entry) {
  const amount = Number(entry.amount) || 0;
  return {
    caption: Number.isFinite(entry.at) ? new Intl.DateTimeFormat(textCode, TIME).format(entry.at) : "",
    value: `${amount > 0 ? "+" : "−"}${formatAmount(Math.abs(amount))}`,
    remark: entry.text,
    isLit: amount > 0,
  };
}

function buildLeaf(rows) {
  const leaf = build("div", "leaf");
  leaf.append(buildConstellation(rows, STAR_STEP));
  return leaf;
}

function layOut(entries) {
  const rows = entries.map(describe);
  const leaves = Array.from({ length: Math.ceil(rows.length / LEAF_ROWS) }, (_, index) =>
    buildLeaf(rows.slice(index * LEAF_ROWS, (index + 1) * LEAF_ROWS)),
  );
  setLeaves(byId("entries"), leaves);
  byId("empty").hidden = rows.length > 0;
}

function render(data, before) {
  state = { balance: Number(data.balance) || 0, cash: Number(data.cash) || 0 };
  byId("holder").textContent = data.name || "";
  byId("number").textContent = data.number || "";
  stopCounters();
  counters = [
    countTo(byId("balance"), before.balance, state.balance, BALANCE_DIGITS),
    countTo(byId("cash"), before.cash, state.cash, CASH_DIGITS),
  ];
  byId("balance-caption").textContent = plural("balance.caption", state.balance);
  byId("cash-caption").textContent = plural("cash.caption", state.cash);
  layOut(data.history || []);
}

function openCounter(data) {
  setTexts(data.locale, data.texts);
  clearFields();
  lockButtons(false);
  byId("hall").hidden = false;
  byId("entries").dataset.leaf = 0;
  render(data, { balance: 0, cash: 0 });
  turnTo(TABS[0].id);
  playIntro(device, intro);
  sparkBurst(...centerOf(device), intro === "long" ? { count: 34, force: 2 } : { count: 12, force: 1.2 });
  intro = "short";
}

function celebrate(before) {
  const balance = byId("balance");
  const cash = byId("cash");
  if (state.cash < before.cash) pour(cash, balance);
  else if (state.cash > before.cash) pour(balance, cash);
  else if (state.balance < before.balance) pour(balance, document.querySelector('.station[aria-current="true"]'));
}

function applyState(data) {
  const before = state;
  clearFields();
  lockButtons(false);
  render(data, before);
  showConfirm(null);
  celebrate(before);
  if (data.message) showToast("success", data.message);
}

function fail(data) {
  lockButtons(false);
  shudder();
  sparkBurst(...centerOf(device), { count: 26, force: 2.2, color: EMBER });
  showToast("error", data.message || t("errors.failed"));
}

function request(name, data) {
  complain("");
  lockButtons(true);
  spin();
  if (inGame) toGame(name, data);
  else playPreview(name, data);
}

function readAmount(id, limit, tooMuch) {
  const field = byId(id);
  const amount = AMOUNT.test(field.value) ? Number(field.value) : 0;
  if (amount && amount <= limit) return amount;
  complain(t(amount ? tooMuch : "errors.amountMissing"), field);
  return 0;
}

function deposit() {
  const amount = readAmount("deposit-amount", state.cash, "errors.insufficientCash");
  if (amount) request("deposit", { amount });
}

function withdraw() {
  const amount = readAmount("withdraw-amount", state.balance, "errors.insufficient");
  if (amount) request("withdraw", { amount });
}

function check() {
  const number = byId("transfer-number").value.trim().toUpperCase();
  if (!NUMBER.test(number)) {
    complain(t("errors.notANumber"), byId("transfer-number"));
    return;
  }
  const amount = readAmount("transfer-amount", state.balance, "errors.insufficient");
  if (amount) request("check", { number, amount, memo: byId("transfer-memo").value.replace(/\s+/g, " ").trim() });
}

function transfer() {
  if (order) request("transfer", order);
}

function fillIn(id, amount) {
  byId(id).value = amount > 0 ? String(amount) : "";
  complain("");
  byId(id).focus();
}

function closeCounter() {
  stopCounters();
  calm();
  byId("hall").hidden = true;
  if (inGame) toGame("close");
  else playPreview("close");
}

const ORDERS = { deposit, withdraw, transfer: check };

setUpDevice(turnTo);

for (const [tab, act] of Object.entries(ORDERS)) {
  sections.find((section) => section.dataset.tab === tab).addEventListener("submit", (event) => {
    event.preventDefault();
    act();
  });
}

for (const field of fields) {
  field.addEventListener("input", () => {
    if (field.inputMode === "numeric") field.value = field.value.replace(/\D/g, "");
    complain("");
  });
}

byId("deposit-all").addEventListener("click", () => fillIn("deposit-amount", state.cash));
byId("withdraw-all").addEventListener("click", () => fillIn("withdraw-amount", state.balance));
byId("confirm-yes").addEventListener("click", transfer);
byId("confirm-no").addEventListener("click", () => showConfirm(null));
byId("close").addEventListener("click", closeCounter);

window.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    event.preventDefault();
    closeCounter();
    return;
  }
  const step = LEAF_KEYS[event.key];
  if (step && device.dataset.tab === HISTORY) turnLeaf(byId("entries"), step);
});

fromGame("rw-bank:open", openCounter);
fromGame("rw-bank:state", applyState);
fromGame("rw-bank:error", fail);
fromGame("rw-bank:confirm", (data) => {
  lockButtons(false);
  showConfirm(data);
});

loadFonts();
toGame("ready");
