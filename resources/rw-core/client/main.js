// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const offers = new Map();
let waiting = [];

function call(name, part, values) {
  const offer = offers.get(name);
  if (!offer) throw new Error(`Service ${name} is missing, no module provides it`);
  if (typeof offer.service[part] !== "function") throw new Error(`Service ${name} from ${offer.module} has no part ${part}`);
  return offer.service[part](...values);
}

function service(name, parts) {
  return Object.fromEntries(parts.map((part) => [part, (...values) => call(name, part, values)]));
}

function provide(module, name, parts) {
  const current = offers.get(name);
  if (current && current.module !== module) throw new Error(`Service ${name} already comes from ${current.module}, ${module} cannot provide it too`);
  offers.set(name, { module, service: parts });
  wake();
}

function has(name) {
  return offers.has(name);
}

function wake() {
  const ready = waiting.filter((entry) => entry.names.every(has));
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

Exports.register("core", { service, provide, has, when });

Events.on("resourceStop", (name) => {
  for (const [serviceName, offer] of offers) if (offer.module === name) offers.delete(serviceName);
  waiting = waiting.filter((entry) => entry.module !== name);
});
