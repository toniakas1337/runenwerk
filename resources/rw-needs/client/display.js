// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const INN = "inn";
const HERE = "here";
const PACK = "pack";

function isInn(data) {
  return data?.table?.kind === INN && !data.staff;
}

function readState({ table, cash, texts }) {
  const ways = [{ id: HERE, name: texts["table.inn.here"] }, { id: PACK, name: texts["table.inn.pack"] }];
  return {
    goods: table.offers.map(({ id, name, text, price, canPack }) => ({ id, item: id, name, text, price, max: 1, ways: canPack ? ways : [] })),
    money: { cash },
  };
}

function readScene(data) {
  return { title: data.texts["table.inn.title"], extras: [{ id: "window", name: data.texts["provisions.title"] }], ...readState(data) };
}

function readOrder(id, { way }) {
  return { action: "order", item: id, pack: way === PACK };
}

module.exports = { isInn, readScene, readState, readOrder };
