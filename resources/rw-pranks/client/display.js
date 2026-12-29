// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const SHOP = "shop";

function isShop(data) {
  return data?.view?.mode === SHOP;
}

function carried(texts, amount) {
  if (!amount) return "";
  return String(texts[amount === 1 ? "shop.have.one" : "shop.have.other"] ?? "").replace("{count}", amount);
}

function readState({ view, texts }) {
  return {
    goods: view.goods.map(({ id, name, text, price, amount }) => ({ id, item: id, name, text, price, max: 1, note: carried(texts, amount) })),
    money: { cash: view.cash },
  };
}

function readScene(data) {
  return { title: data.texts["headings.shop"], ...readState(data) };
}

function readOrder(id) {
  return { action: "buy", id };
}

module.exports = { isShop, readScene, readState, readOrder };
