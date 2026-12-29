// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const offers = new Map();
const contracts = new Map();
let waiting = [];

function call(name, part, values) {
  const offer = offers.get(name);
  if (!offer) throw new Error(`Service ${name} is missing, no module provides it`);
  if (typeof offer.service[part] !== "function") throw new Error(`Service ${name} from ${offer.module} has no part ${part}`);
  return offer.service[part](...values);
}

function agree(name, parts) {
  contracts.set(name, [...parts]);
}

function service(name, parts) {
  const names = parts ?? contracts.get(name) ?? [];
  return Object.fromEntries(names.map((part) => [part, (...values) => call(name, part, values)]));
}

function has(name, part) {
  const offer = offers.get(name);
  return Boolean(offer) && (part === undefined || typeof offer.service[part] === "function");
}

function provide(module, name, parts) {
  const current = offers.get(name);
  if (current && current.module !== module) throw new Error(`Service ${name} already comes from ${current.module}, ${module} cannot provide it too`);
  offers.set(name, { module, service: parts });
  wake();
}

function wake() {
  const ready = waiting.filter((entry) => entry.names.every((name) => has(name)));
  waiting = waiting.filter((entry) => !ready.includes(entry));
  for (const entry of ready) {
    Promise.resolve()
      .then(entry.run)
      .catch((err) => console.error(`[rw-core] ${entry.module} failed during setup:`, err));
  }
}

function when(module, names, run) {
  waiting = [...waiting, { module, names, run }];
  wake();
}

function clear(module) {
  for (const [name, offer] of offers) if (offer.module === module) offers.delete(name);
  waiting = waiting.filter((entry) => entry.module !== module);
}

function pending() {
  return waiting.map((entry) => ({ module: entry.module, missing: entry.names.filter((name) => !has(name)) }));
}

function origins() {
  return new Map([...offers].map(([name, offer]) => [name, offer.module]));
}

function gaps(name) {
  const offer = offers.get(name);
  if (!offer) return [];
  return (contracts.get(name) ?? []).filter((part) => typeof offer.service[part] !== "function");
}

module.exports = { service, has, provide, when, agree, clear, origins, gaps, pending };
