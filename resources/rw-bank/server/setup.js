// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;

const RESOURCE = "rw-bank";

const Locale = Core.locale(RESOURCE);

function freeName(counters) {
  let number = 1;
  while (counters.has(`bank-${number}`)) number += 1;
  return `bank-${number}`;
}

function register({ counters, may, set, remove }) {
  Core.registerPlace(RESOURCE, {
    id: "counter",
    order: 20,
    group: Locale.text("setup.title"),
    name: Locale.text("setup.counter.name"),
    about: Locale.text("setup.counter.about"),
    may,
    list: () => [...counters].map(([name, place]) => ({ id: name, name, place })),
    missing: () => (counters.size ? [] : [Locale.text("setup.counter.missing")]),
    fields: () => [{ id: "name", kind: "text", label: Locale.text("setup.counter.label"), hint: Locale.text("setup.counter.hint"), value: freeName(counters), max: 24 }],
    set: (player, { name }) => set(player, name, Number(player.location()?.yaw)),
    remove,
  });
}

module.exports = { register };
