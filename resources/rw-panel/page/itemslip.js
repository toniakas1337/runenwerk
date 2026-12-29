// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const ITEM_SEARCH_MS = 250;
const ITEM_WORD_MIN = 2;
const ITEM_AMOUNT_MAX = 100;

let itemSearch = null;

function itemLimit() {
  return Math.min(ITEM_AMOUNT_MAX, itemSearch.chosen?.limit ?? ITEM_AMOUNT_MAX);
}

function chooseItem(item) {
  itemSearch = { ...itemSearch, chosen: item };
  itemSearch.error.textContent = "";
  drawItems();
}

function buildItem(item) {
  return buildEntry({ id: `item-${item.item}`, name: item.name, remark: item.item, value: item.category, isCurrent: item.item === itemSearch.chosen?.item }, () => chooseItem(item));
}

function drawItems() {
  const { items, results, word } = itemSearch;
  const hint = word.length < ITEM_WORD_MIN ? "item.start" : "item.noMatch";
  refill(results, items.length ? items.map(buildItem) : [build("p", "page-empty", t(hint))]);
}

function searchItems(text) {
  clearTimeout(itemSearch.timer);
  const word = text.trim();
  const timer = word.length < ITEM_WORD_MIN ? 0 : setTimeout(() => request("items", { text: word }), ITEM_SEARCH_MS);
  itemSearch = { ...itemSearch, word, timer, chosen: null };
  if (!timer) itemSearch = { ...itemSearch, items: [] };
  if (!timer) drawItems();
}

function submitItem(number, amount) {
  const count = readNumber(amount);
  const max = itemLimit();
  const isWrong = count === null || count < 1 || count > max;
  if (!itemSearch.chosen) itemSearch.error.textContent = t("item.choose");
  else if (isWrong) itemSearch.error.textContent = t("item.range", { max });
  else act("item", { number, item: itemSearch.chosen.item, amount: count });
}

function askItem() {
  const number = record.number;
  const title = t("item.slipTitle", { name: recordName() });
  const form = build("form", "question item-form");
  const search = buildSlipField("input", "wide", t("item.search"), "");
  const amount = buildSlipField("input", "short", t("item.amount"), "1");
  const results = build("div", "page-scroll item-results");
  const error = build("p", "input-error");
  const actions = build("div", "page-actions");
  search.field.maxLength = 40;
  search.field.spellcheck = false;
  search.field.addEventListener("input", () => searchItems(search.field.value));
  amount.field.inputMode = "numeric";
  amount.field.maxLength = 3;
  error.setAttribute("role", "alert");
  actions.append(build("button", "button", t("item.confirm")), buildQuietButton(t("question.cancel"), () => liftSlip(book)));
  form.noValidate = true;
  form.append(buildPageHead(title), search.frame, softenEdges(walkByArrows(results, ".entry")), amount.frame, error, actions);
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    submitItem(number, amount.field);
  });
  itemSearch = { results, error, word: "", items: [], chosen: null, timer: 0 };
  drawItems();
  laySlip(book, "left", title, [form], () => {
    clearTimeout(itemSearch.timer);
    itemSearch = null;
  });
  search.field.focus({ preventScroll: true });
}

function buildItemPart() {
  const give = buildQuietButton(t("item.give"), askItem);
  give.dataset.key = "item-give";
  return [build("h3", "page-sub", t("item.title")), give];
}

receivers.items = (data) => {
  if (!itemSearch || data.text !== itemSearch.word) return;
  itemSearch = { ...itemSearch, items: data.items };
  drawItems();
};
finishers.item = () => liftSlip(book);
