// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const WHOLE = /^[1-9]\d{0,4}$/;

const panel = { data: null, tab: "", picked: "", person: 0, onOrder: () => {} };

function coins(amount) {
  return plural("coins", amount, { amount: amount.toLocaleString(textCode) });
}

function potionRow({ id, name, count }) {
  return { id, name, value: `${count} ×`, max: count };
}

function recipeRow(recipe) {
  const needs = recipe.needs.map(({ name, amount }) => `${amount} × ${name}`).join(", ");
  const state = recipe.isStrong && recipe.isKnown ? "strong" : recipe.isKnown ? "known" : "unknown";
  return { id: recipe.id, name: recipe.name, remark: needs, value: t(`recipes.${state}`) };
}

function goodsRow({ id, name, seller, price, amount }) {
  return { id, name: `${amount} × ${name}`, remark: seller, value: t("each", { coins: coins(price) }), max: amount, price };
}

const PANELS = {
  ingredients: {
    rows: (data) => data.ingredients.filter(({ count }) => count > 0).map(({ id, name, count }) => ({ id, name, value: `${count} ×` })),
  },
  recipes: { rows: (data) => data.recipes.map(recipeRow) },
  potions: {
    rows: (data) => data.potions.map(potionRow),
    price: "total",
    hasPeople: true,
    closed: (data) => (data.maySell ? (data.near.length ? "" : "potions.nobody") : "potions.closed"),
    order: (row, amount, price) => ({ action: "offer", recipe: row.id, to: panel.person, amount, price }),
  },
  places: { rows: () => [] },
  buy: {
    rows: (data) => data.goods.filter((entry) => !entry.isMine).map(goodsRow),
    total: (row, amount) => row.price * amount,
    order: (row, amount) => ({ action: "buy", id: row.id, amount, price: row.price }),
  },
  sell: {
    rows: (data) => data.potions.filter(({ fallback }) => fallback > 0).map((potion) => ({ ...potionRow(potion), price: potion.fallback })),
    total: (row, amount) => row.price * amount,
    order: (row, amount) => ({ action: "sell", recipe: row.id, amount }),
  },
  stock: {
    rows: (data) => data.potions.map((potion) => ({ ...potionRow(potion), advice: potion.price })),
    price: "price",
    order: (row, amount, price) => ({ action: "stock", recipe: row.id, amount, price }),
  },
  mine: {
    rows: (data) => data.goods.filter((entry) => entry.isMine).map((entry) => ({ ...goodsRow(entry), remark: "" })),
    order: (row, amount) => ({ action: "takeBack", id: row.id, amount }),
  },
};

function currentRow() {
  return PANELS[panel.tab].rows(panel.data).find((row) => row.id === panel.picked);
}

function buildRow(row, canPick) {
  const item = build("li");
  const pick = build(canPick ? "button" : "div", "pick");
  const label = build("p", "label");
  label.append(build("span", "", row.name));
  if (row.remark) label.append(build("span", "remark", row.remark));
  pick.append(label, build("i", "leader"), build("em", "", row.value));
  if (canPick) {
    pick.type = "button";
    pick.addEventListener("click", () => pickRow(row.id));
  }
  if (canPick && row.id === panel.picked) item.setAttribute("aria-current", "true");
  item.append(pick);
  return item;
}

function buildPlaceRow(name, remark, key, order) {
  const item = build("li");
  const label = build("p", "label");
  const button = build("button", "button quiet", t(key));
  const pick = build("div", "pick");
  label.append(build("span", "", name));
  if (remark) label.append(build("span", "remark", remark));
  button.type = "button";
  button.addEventListener("click", () => panel.onOrder(order));
  pick.append(label, build("i", "leader"), button);
  item.append(pick);
  return item;
}

function placeRows({ kinds, places }) {
  return [
    ...kinds.map((kind) => buildPlaceRow(kind.name, "", "places.here", { action: "set", kind: kind.id })),
    build("li", "group"),
    ...places.map((place) => buildPlaceRow(place.kind, `${place.name}, ${place.area}`, "places.remove", { action: "remove", name: place.name })),
  ];
}

function buildPerson({ id, name }) {
  const level = buildLevel(name, "");
  level.setAttribute("aria-checked", String(id === panel.person));
  level.addEventListener("click", () => {
    panel.person = id;
    showPeople();
  });
  return level;
}

function showPeople() {
  const { near = [] } = panel.data;
  if (!near.some(({ id }) => id === panel.person)) panel.person = near[0]?.id ?? 0;
  byId("people").replaceChildren(...near.map(buildPerson));
}

function complain(text, field) {
  byId("order-error").textContent = text;
  byId("field-amount").classList.toggle("invalid", field === "amount");
  byId("field-price").classList.toggle("invalid", field === "price");
  if (!field) return;
  shudder();
  byId(field).focus();
}

function readWhole(id, max) {
  const { value } = byId(id);
  const amount = WHOLE.test(value) ? Number(value) : 0;
  if (amount && amount <= max) return amount;
  complain(t(`errors.${id}`, { max: max.toLocaleString(textCode) }), id);
  return 0;
}

function labelSubmit() {
  const definition = PANELS[panel.tab];
  const row = currentRow();
  if (!definition.order || !row) return;
  const amount = Number(byId("amount").value) || 0;
  byId("submit").textContent = definition.total ? t(`${panel.tab}.submit`, { coins: coins(definition.total(row, amount)) }) : t(`${panel.tab}.submit`);
}

function pickRow(id) {
  panel.picked = id;
  const row = currentRow();
  byId("amount").value = "1";
  byId("price").value = row?.advice ? String(row.advice) : "";
  showRows();
}

function showRows() {
  const definition = PANELS[panel.tab];
  const rows = definition.rows(panel.data);
  const closed = definition.closed?.(panel.data) ?? "";
  const canOrder = Boolean(definition.order) && rows.length > 0 && !closed;
  const isPlaces = panel.tab === "places";
  if (canOrder && !currentRow()) {
    pickRow(rows[0].id);
    return;
  }
  const scrolled = byId("rows").scrollTop;
  byId("rows").replaceChildren(...(isPlaces ? placeRows(panel.data) : rows.map((row) => buildRow(row, canOrder))));
  byId("rows").scrollTop = scrolled;
  byId("rows").hidden = !isPlaces && !rows.length;
  byId("panel-empty").textContent = rows.length || isPlaces ? (closed ? t(closed) : "") : t(`${panel.tab}.empty`);
  byId("panel-empty").hidden = !byId("panel-empty").textContent;
  byId("order").hidden = !canOrder;
  byId("people").hidden = !definition.hasPeople;
  byId("field-price").hidden = !definition.price;
  byId("price-label").textContent = definition.price ? t(`fields.${definition.price}`) : "";
  byId("panel").className = canOrder ? `with-order${definition.hasPeople ? " with-people" : ""}` : "";
  if (definition.hasPeople) showPeople();
  complain("");
  labelSubmit();
}

function showPanel(tab, data) {
  if (tab !== panel.tab) panel.picked = "";
  panel.tab = tab;
  panel.data = data;
  byId("panel-title").textContent = t(`${tab}.title`);
  byId("panel-hint").textContent = t(`${tab}.hint`);
  showRows();
}

function submitOrder() {
  const definition = PANELS[panel.tab];
  const row = currentRow();
  if (!definition.order || !row) return;
  complain("");
  const amount = readWhole("amount", row.max);
  if (!amount) return;
  const limit = definition.price === "total" ? panel.data.maxPrice * amount : panel.data.maxPrice;
  const price = definition.price ? readWhole("price", limit) : 0;
  if (definition.price && !price) return;
  panel.onOrder(definition.order(row, amount, price));
}

byId("order").addEventListener("submit", (event) => {
  event.preventDefault();
  submitOrder();
});
for (const id of ["amount", "price"]) {
  byId(id).addEventListener("input", () => {
    byId(id).value = byId(id).value.replace(/\D/g, "");
    complain("");
    labelSubmit();
  });
}
