// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const { report } = require("./base.js");
const Models = require("./models.js");

const KEY = /^[\w:.-]{1,80}$/;

const offers = new Map();

function offer({ module, name, goods }) {
  if (typeof goods !== "function") throw new Error(`${module} offers goods without a function that lists them`);
  const entry = { name: String(name), goods };
  offers.set(module, entry);
  return () => offers.get(module) === entry && offers.delete(module);
}

function drop(module) {
  offers.delete(module);
}

async function read({ name, goods }) {
  try {
    const rows = (await goods()).filter(({ id }) => KEY.test(id));
    return { name, goods: rows.map(({ id, name: title }) => ({ id, name: String(title), ...Models.describe(id) })) };
  } catch (err) {
    report(err);
    return { name, goods: [] };
  }
}

async function overview() {
  const groups = await Promise.all([...offers.values()].map(read));
  return groups.filter(({ goods }) => goods.length).sort((a, b) => a.name.localeCompare(b.name));
}

async function find(id) {
  const groups = await overview();
  return groups.flatMap(({ goods }) => goods).find((good) => good.id === id) ?? null;
}

module.exports = { offer, drop, overview, find };
