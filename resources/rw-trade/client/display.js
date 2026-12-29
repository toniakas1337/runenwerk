// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const SHOP = "shop";

function isShop(data) {
  return data?.view?.mode === SHOP;
}

function readState({ view }) {
  const { goods, cash, balance } = view;
  return {
    goods: goods.map(({ id, item, name, price, amount }) => ({ id, item, name, price, stock: amount })),
    money: { cash, balance },
  };
}

function readScene({ view, texts }) {
  const seller = view.owner ? String(texts["shop.of"] ?? "").replace("{name}", view.owner) : "";
  return { title: view.title, subtitle: seller, hasGhosts: true, ...readState({ view }) };
}

function readOrder(id, { amount, price }) {
  return { action: "buy", id, amount, price };
}

module.exports = { isShop, readScene, readState, readOrder };
