// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Places = require("./places");

const ID = /^[a-z0-9][a-z0-9-]{0,31}$/;
const NEEDED = ["may", "open"];
const LAST = 1000;

const desks = new Map();

function register(module, desk) {
  if (!ID.test(desk?.id ?? "")) throw new Error(`${module} registers a desk without a usable id`);
  for (const part of NEEDED) {
    if (typeof desk[part] !== "function") throw new Error(`The desk ${desk.id} from ${module} has no part ${part}`);
  }
  const key = `${module}/${desk.id}`;
  desks.set(key, { ...desk, key, module });
}

function clear(module) {
  for (const [key, desk] of desks) if (desk.module === module) desks.delete(key);
}

function fromPlace(kind) {
  const { key, module, group, order, may, open } = kind;
  return { key, module, group, name: group, order, may, open };
}

function listAll() {
  const own = [...desks.values()];
  const covered = new Set(own.map((desk) => desk.module));
  const borrowed = new Map();
  for (const kind of Places.withPage()) if (!covered.has(kind.module) && !borrowed.has(kind.module)) borrowed.set(kind.module, fromPlace(kind));
  return [...own, ...borrowed.values()].sort((a, b) => (a.order ?? LAST) - (b.order ?? LAST));
}

async function isAllowed(player, desk) {
  try {
    return (await desk.may(player)) === true;
  } catch (err) {
    console.error(`[rw-core] ${desk.module} cannot say who may open the desk ${desk.id ?? desk.key}:`, err);
    return false;
  }
}

function describe(desk) {
  return { key: desk.key, group: desk.group ?? desk.module, name: desk.name ?? desk.key, about: desk.about ?? "" };
}

async function overview(player) {
  const all = listAll();
  const answers = await Promise.all(all.map((desk) => isAllowed(player, desk)));
  return all.filter((desk, index) => answers[index]).map(describe);
}

async function find(player, key) {
  const desk = listAll().find((entry) => entry.key === key);
  return desk && (await isAllowed(player, desk)) ? desk : null;
}

async function read(player, key) {
  const desk = await find(player, key);
  return desk ? describe(desk) : null;
}

async function open(player, key) {
  const desk = await find(player, key);
  if (!desk) return false;
  await desk.open(player);
  return true;
}

module.exports = { register, clear, reader: () => ({ overview, read, open }) };
