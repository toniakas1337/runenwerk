// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;

const RESOURCE = "rw-arrival";

const Locale = Core.locale(RESOURCE);

function register({ places, keys, nameOf, may, set, remove }) {
  for (const key of keys) {
    const name = nameOf(key);
    Core.registerPlace(RESOURCE, {
      id: key,
      order: 10,
      group: Locale.text("setup.title"),
      name,
      about: Locale.text(`setup.${key}.about`),
      isSingle: true,
      may,
      list: () => (places.has(key) ? [{ id: key, name, place: places.get(key) }] : []),
      missing: () => (places.has(key) ? [] : [Locale.text(`setup.${key}.missing`)]),
      set: (player) => set(player, key, Number(player.location()?.yaw)),
      remove: () => remove(key),
    });
  }
}

module.exports = { register };
