// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const SHOP = "shop";
const TREAT = "treat";
const OWN = "own";
const KIND = "kind:";
const AWAY = "post";

function isShop(data) {
  return data?.view?.mode === SHOP;
}

function fill(text, values) {
  return String(text ?? "").replace(/\{(\w+)\}/g, (slot, name) => values[name] ?? slot);
}

function coins(texts, amount) {
  return fill(texts[amount === 1 ? "coins.one" : "coins.other"], { amount });
}

function suggest(texts, index) {
  const names = String(texts["shop.suggestions"] ?? "").split(",").map((name) => name.trim()).filter(Boolean);
  return names[index % Math.max(1, names.length)] ?? "";
}

function readKind({ texts, view, seed }, kind, index) {
  const { min, max } = view.name;
  return {
    id: `${KIND}${kind.id}`,
    item: `pet:${kind.id}`,
    name: kind.name,
    text: kind.text,
    price: kind.price,
    max: 1,
    looks: kind.looks,
    reason: view.pet ? fill(texts["shop.already"], { name: view.pet.name }) : "",
    field: { label: texts["fields.name"], min, max, suggestion: suggest(texts, seed + index), error: fill(texts["errors.nameLength"], { min, max }) },
  };
}

function readTreat({ texts, view: { treat } }) {
  return { id: TREAT, item: "pet_treat", name: treat.name, text: texts["shop.treatHint"], price: treat.price, max: treat.max };
}

function readOwn({ texts, view: { pet } }) {
  const { name, kind, refund, state } = pet;
  const words = { name, coins: coins(texts, refund) };
  return {
    id: OWN,
    item: `pet:${kind}`,
    name,
    text: fill(texts[`states.${state}`], words),
    price: refund,
    max: 1,
    isPayout: true,
    takesLess: true,
    reason: state === AWAY ? texts["home.giveLater"] : "",
    action: fill(texts["shop.handBack"], words),
    confirm: fill(texts["shop.handBackSure"], words),
  };
}

function readState(data) {
  const { kinds, pet, cash } = data.view;
  const goods = [...kinds.map((kind, index) => readKind(data, kind, index)), readTreat(data), ...(pet ? [readOwn(data)] : [])];
  return { goods, money: { cash } };
}

function readScene(data) {
  return { title: data.view.title, view: "self", ...readState(data) };
}

function readOrder(id, { amount, price, look, text }) {
  if (id === TREAT) return { action: "treats", amount };
  if (id === OWN) return { action: "handBack" };
  return { action: "buy", kind: id.slice(KIND.length), look, name: text, price };
}

function readTrial(id, look, { pet }) {
  return id.startsWith(KIND) && !pet ? { action: "try", kind: id.slice(KIND.length), look } : null;
}

module.exports = { isShop, readScene, readState, readOrder, readTrial };
