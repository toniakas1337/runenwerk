// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const BAG = "bag";
const GOODS = "goods";
const COUNTER_RUNES = { shop: 8, goods: 9, bag: 10 };

const picks = { [GOODS]: null, [BAG]: null };
let counter = null;
let keeperSection = GOODS;

function pickedGoods() {
  return counter.goods.find(({ id }) => id === picks[GOODS]);
}

function pickedWare() {
  return counter.bag.find(({ item }) => item === picks[BAG]);
}

function onCounter(item) {
  return counter.goods.find((row) => row.item === item);
}

function startAmount(id, max) {
  byId(id).value = "1";
  byId(id).dataset.max = max;
  forgive(byId(id).form);
}

function startGoods(row) {
  picks[GOODS] = row?.id ?? null;
  if (!row) return;
  startAmount(counter.mode === "shop" ? "buy-amount" : "back-amount", row.amount);
  byId("new-price").value = String(row.price);
  forgive(byId("price-form"));
}

function startWare(row) {
  picks[BAG] = row?.item ?? null;
  if (!row) return;
  startAmount("offer-amount", row.amount);
  byId("offer-price").value = String(onCounter(row.item)?.price ?? "");
}

function chooseGoods(row) {
  startGoods(row);
  showCounter(counter);
}

function chooseWare(row) {
  startWare(row);
  showCounter(counter);
}

function goodsRows(goods) {
  return goods.map((row) => buildEntry({
    id: `goods:${row.id}`,
    name: row.name,
    value: row.amount ? count(row.amount) : t("keeper.soldOut"),
    strong: count(row.price),
    isCurrent: row.id === picks[GOODS],
  }, () => chooseGoods(row)));
}

function describePurse(total) {
  const { cash, balance } = counter;
  if (total <= cash) return t("shop.fromPouch", { coins: coins(cash) });
  if (balance !== null && total <= balance) return t("shop.fromAccount");
  return t("shop.tooLittle", { coins: coins(cash) });
}

function showTotal() {
  if (counter?.mode !== "shop") return;
  const row = pickedGoods();
  if (!row) return;
  const total = row.price * (Number(byId("buy-amount").value) || 0);
  byId("buy-price").textContent = coins(row.price);
  byId("buy-total").textContent = coins(total);
  byId("buy-note").textContent = describePurse(total);
  byId("buy-note").classList.toggle("short", total > counter.cash && total > (counter.balance ?? 0));
}

function showShop(data) {
  if (!pickedGoods()) startGoods(data.goods[0]);
  const row = pickedGoods();
  showSpread(book, "shop");
  writeHead("shop-head", data.title, t("shop.of", { name: data.owner }));
  refill(byId("shop-goods"), row ? goodsRows(data.goods) : [buildEmpty(t("shop.empty"))]);
  hideAll(["shop-columns", "buy-head", "buy-form"], !row);
  if (!row) return;
  byId("buy-amount").dataset.max = row.amount;
  writeHead("buy-head", row.name, t("shop.left", { amount: count(row.amount) }));
  showTotal();
}

function showTill({ till, feePercent }) {
  byId("till-sum").textContent = till ? t(feePercent ? "keeper.tillAfterFee" : "keeper.till", { coins: coins(till), percent: count(feePercent) }) : t("keeper.tillEmpty");
  byId("empty-till").hidden = !till;
}

function showGoods(data) {
  if (!pickedGoods()) startGoods(data.goods[0]);
  const row = pickedGoods();
  const used = data.goods.reduce((sum, { amount }) => sum + amount, 0);
  writeHead("goods-head", data.title, t("keeper.of", { name: data.owner }), t("keeper.space", { used: count(used), max: count(data.maxPieces) }));
  refill(byId("goods"), row ? goodsRows(data.goods) : [buildEmpty(t("keeper.goodsEmpty"))]);
  showTill(data);
  hideAll(["goods-columns"], !row);
  hideAll(["price-form", "back-form"], !row?.amount);
  byId("clear").hidden = !row || row.amount > 0;
  byId("restock").textContent = t(row ? "keeper.restock" : "keeper.fill");
  byId("restock").classList.toggle("quiet", row?.amount > 0);
  byId("restock").hidden = row ? !data.bag.some(({ item }) => item === row.item) : false;
  if (!row) {
    writeHead("ware-head", t("keeper.first"), t("keeper.firstNote"));
    return;
  }
  byId("back-amount").dataset.max = row.amount;
  writeHead("ware-head", row.name, row.amount ? t("keeper.stockNote", { amount: count(row.amount) }) : t("keeper.soldOutNote"));
}

function showWares(data) {
  if (!pickedWare()) startWare(data.bag[0]);
  const row = pickedWare();
  refill(byId("wares"), row ? data.bag.map((ware) => buildEntry({
    id: `bag:${ware.item}`,
    name: ware.name,
    strong: count(ware.amount),
    isCurrent: ware.item === picks[BAG],
  }, () => chooseWare(ware))) : [buildEmpty(t("keeper.bagEmpty"))]);
  hideAll(["wares-columns", "offer-head", "offer-form"], !row);
  if (!row) return;
  byId("offer-amount").dataset.max = row.amount;
  writeHead("offer-head", row.name, t("held", { amount: count(row.amount) }));
  byId("offer-note").textContent = onCounter(row.item) ? t("keeper.knownNote") : t("keeper.newNote", { max: count(data.maxPrice) });
}

function showKeeper(data) {
  showSpread(book, keeperSection);
  showGoods(data);
  showWares(data);
}

function showCounter(data) {
  counter = data;
  if (data.mode === "shop") showShop(data);
  else showKeeper(data);
}

function turnKeeper(section) {
  keeperSection = section;
  showSpread(book, section);
}

function leaveCounter() {
  counter = null;
  keeperSection = GOODS;
  Object.assign(picks, { [GOODS]: null, [BAG]: null });
}

function onSubmit(id, run) {
  byId(id).addEventListener("submit", (event) => {
    event.preventDefault();
    forgive(event.target);
    run();
  });
}

function restock() {
  const row = pickedGoods();
  const ware = row && counter.bag.find(({ item }) => item === row.item);
  if (ware) chooseWare(ware);
  turnKeeper(BAG);
}

onSubmit("buy-form", () => {
  const row = pickedGoods();
  const amount = readNumber("buy-amount", row.amount, "amount");
  if (amount) order({ action: "buy", id: row.id, amount, price: row.price });
});
onSubmit("price-form", () => {
  const price = readNumber("new-price", counter.maxPrice, "price");
  if (price) order({ action: "price", id: pickedGoods().id, price });
});
onSubmit("back-form", () => {
  const row = pickedGoods();
  const amount = readNumber("back-amount", row.amount, "amount");
  if (amount) order({ action: "takeBack", id: row.id, amount });
});
onSubmit("offer-form", () => {
  const row = pickedWare();
  const amount = readNumber("offer-amount", row.amount, "amount");
  const price = amount && readNumber("offer-price", counter.maxPrice, "price");
  if (price) order({ action: "stock", item: row.item, amount, price });
});
byId("clear").addEventListener("click", () => order({ action: "takeBack", id: pickedGoods().id, amount: 0 }));
byId("restock").addEventListener("click", restock);
byId("empty-till").addEventListener("click", () => order({ action: "empty" }));
byId("buy-amount").addEventListener("input", showTotal);
for (const [spread, rune] of Object.entries(COUNTER_RUNES)) book.querySelector(`[data-spread="${spread}"] .page ~ .page`).append(buildPageSigil(rune));
for (const id of ["shop-goods", "goods", "wares"]) walkByArrows(byId(id), ".entry");
