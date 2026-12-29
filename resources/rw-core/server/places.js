// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const ID = /^[a-z0-9][a-z0-9-]{0,31}$/;
const NEEDED = ["may", "list"];

const kinds = new Map();

function register(module, kind) {
  if (!ID.test(kind?.id ?? "")) throw new Error(`${module} registers a kind of place without a usable id`);
  for (const part of NEEDED) {
    if (typeof kind[part] !== "function") throw new Error(`The kind of place ${kind.id} from ${module} has no part ${part}`);
  }
  const key = `${module}/${kind.id}`;
  kinds.set(key, { ...kind, key, module });
}

function clear(module) {
  for (const [key, kind] of kinds) if (kind.module === module) kinds.delete(key);
}

function inOrder() {
  return [...kinds.values()].sort((a, b) => (a.order ?? 1000) - (b.order ?? 1000));
}

async function isAllowed(player, kind) {
  try {
    return (await kind.may(player)) === true;
  } catch (err) {
    console.error(`[rw-core] ${kind.module} cannot say who may set the places ${kind.id}:`, err);
    return false;
  }
}

async function find(player, key) {
  const kind = kinds.get(key);
  return kind && (await isAllowed(player, kind)) ? kind : null;
}

function describe(kind) {
  return { key: kind.key, module: kind.module, group: kind.group ?? kind.module, name: kind.name ?? kind.id, isSingle: kind.isSingle === true };
}

async function summarize(kind) {
  try {
    const [places, missing] = await Promise.all([kind.count ? kind.count() : kind.list(), kind.missing?.() ?? []]);
    return { ...describe(kind), count: Array.isArray(places) ? places.length : places, missing };
  } catch (err) {
    console.error(`[rw-core] The places ${kind.key} cannot be read:`, err);
    return { ...describe(kind), count: 0, missing: [], isBroken: true };
  }
}

async function overview(player) {
  const answers = new Map();
  for (const kind of kinds.values()) if (!answers.has(kind.module)) answers.set(kind.module, isAllowed(player, kind));
  const allowed = [];
  for (const kind of inOrder()) if (await answers.get(kind.module)) allowed.push(kind);
  return Promise.all(allowed.map(summarize));
}

async function read(player, key) {
  const kind = await find(player, key);
  if (!kind) return null;
  const [places, fields, here] = await Promise.all([kind.list(), kind.fields?.() ?? [], kind.here?.(player) ?? ""]);
  const [hasPage, canSet, canRemove] = [kind.open, kind.set, kind.remove].map((part) => typeof part === "function");
  return { ...(await summarize(kind)), about: kind.about ?? "", hasPage, canSet, canRemove, places, fields, here };
}

async function show(key) {
  const kind = kinds.get(key);
  if (!kind) return [];
  try {
    return (await kind.list()).map(({ id, name, place }) => ({ id, name, place }));
  } catch (err) {
    console.error(`[rw-core] The places ${key} cannot be read:`, err);
    return [];
  }
}

async function set(player, key, values) {
  const kind = await find(player, key);
  return kind?.set ? kind.set(player, values) : null;
}

async function remove(player, key, id) {
  const kind = await find(player, key);
  const place = kind?.remove ? (await kind.list()).find((entry) => entry.id === id && !entry.isFixed) : null;
  return place ? kind.remove(player, id) : null;
}

async function open(player, key) {
  const kind = await find(player, key);
  if (!kind?.open) return false;
  await kind.open(player);
  return true;
}

function withPage() {
  return inOrder().filter((kind) => typeof kind.open === "function");
}

module.exports = { register, clear, withPage, reader: () => ({ overview, read, show, set, remove, open }) };
