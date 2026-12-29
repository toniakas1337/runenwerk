// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const SHELF = "shelf";

function isShop({ mode, goods }) {
  return mode === SHELF && goods.some(({ isMine }) => !isMine);
}

function readState({ goods, cash, texts }) {
  return {
    goods: goods.map(({ id, item, name, seller, price, amount, isMine }) => ({
      id,
      item,
      name,
      text: seller,
      price,
      stock: amount,
      reason: isMine ? texts["buy.own"] : "",
    })),
    money: { cash },
  };
}

function readExtras({ goods, potions, maySell, texts }) {
  const hasOther = potions.length > 0 || maySell || goods.some(({ isMine }) => isMine);
  return hasOther ? [{ id: "window", name: texts["buy.sellOwn"] }] : [];
}

function readScene(data) {
  return { title: data.title, hasGhosts: true, extras: readExtras(data), ...readState(data) };
}

function readOrder(id, { amount, price }) {
  return { action: "buy", id, amount, price };
}

module.exports = { isShop, readScene, readState, readExtras, readOrder };
