// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const HmpInventory = Imports.get("hmp-inventory");

const CURRENCY = "Knuts";

const own = new Map();

function knows(item) {
  return InventoryCatalog.has(item);
}

function has(player, item) {
  return Boolean(player.inventory?.has(item));
}

async function give(player, item, amount) {
  if (own.has(item)) return (await HmpInventory.inventory.add(player, item, amount)) > 0;
  return (await HmpInventory.native.give(player, item, amount)) > 0;
}

async function take(player, item, amount) {
  if (own.has(item)) return (await HmpInventory.inventory.remove(player, item, amount)) > 0;
  return (await HmpInventory.native.remove(player, item, amount)) > 0;
}

function count(player, item) {
  if (own.has(item)) return HmpInventory.inventory.count(player, item);
  return player.inventory?.count(item) ?? 0;
}

function describe(item) {
  const isOwn = own.has(item);
  const definition = isOwn ? HmpInventory.items.get(item) : HmpInventory.items.fromNative(item);
  if (!definition || definition.kind !== "item" || definition.unique || definition.nativeId === CURRENCY) return null;
  return {
    item: definition.nativeId ?? definition.name,
    name: definition.label,
    category: definition.category,
    limit: isOwn ? null : (definition.maxStack ?? null),
  };
}

function search(text, most) {
  const word = String(text).toLowerCase();
  const items = [...own.keys(), ...InventoryCatalog.list({ inventoryable: true }).map(({ itemId }) => itemId)].map(describe).filter(Boolean);
  const matches = items.filter(({ item, name }) => `${item} ${name}`.toLowerCase().includes(word));
  return matches.sort((a, b) => a.name.localeCompare(b.name)).slice(0, most);
}

function isLoose({ variation, equipped }) {
  return !variation && !equipped;
}

async function list(player) {
  const { custom, native } = await HmpInventory.inventory.get(player);
  const held = [
    ...custom.filter(({ name }) => own.has(name)).map(({ name, amount }) => ({ item: name, amount })),
    ...native.filter(isLoose).map(({ itemId, amount }) => ({ item: itemId, amount })),
  ];
  const goods = new Map();
  for (const { item, amount } of held) {
    const found = describe(item);
    if (found) goods.set(found.item, { ...found, amount: amount + (goods.get(found.item)?.amount ?? 0) });
  }
  return [...goods.values()];
}

function register({ id, module, name, text, category, weight, maxStack, run }) {
  HmpInventory.items.register({
    name: id,
    label: name,
    description: text,
    category,
    weight,
    maxStack,
    usable: true,
    consumable: true,
    resource: module,
    use: ({ player }) => run(player),
  });
  own.set(id, module);
  return () => {
    own.delete(id);
    return HmpInventory.items.unregister(id, module);
  };
}

function swap(player, { take: taken = [], give: given = [] }) {
  const step = (op) => ({ item, amount }) => ({ op, itemId: item, count: amount });
  const steps = [...taken.map(step("remove")), ...given.map(step("give"))];
  return new Promise((resolve, reject) => {
    player.inventory.patch(steps, {}, (err) => {
      if (!err) resolve(true);
      else if (err.code === "INSUFFICIENT_COUNT") resolve(false);
      else reject(Object.assign(new Error(err.message ?? err.code), { code: err.code }));
    });
  });
}

module.exports = { knows, has, give, take, count, list, describe, search, swap, register };
