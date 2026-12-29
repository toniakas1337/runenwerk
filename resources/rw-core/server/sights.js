// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const ID = /^[a-z0-9][a-z0-9-]{0,31}$/;

const sights = new Map();

function register(module, sight) {
  if (!ID.test(sight?.id ?? "")) throw new Error(`${module} registers a sight without a usable id`);
  if (!ID.test(sight.kind ?? "")) throw new Error(`The sight ${sight.id} from ${module} has no usable kind`);
  if (typeof sight.list !== "function") throw new Error(`The sight ${sight.id} from ${module} has no part list`);
  const key = `${module}/${sight.id}`;
  sights.set(key, { ...sight, key, module });
}

function clear(module) {
  for (const [key, sight] of sights) if (sight.module === module) sights.delete(key);
}

async function look(sight, player, character) {
  try {
    const entries = await sight.list(player, character);
    return entries.map((entry) => ({ ...entry, key: `${sight.key}/${entry.id}`, kind: sight.kind }));
  } catch (err) {
    console.error(`[rw-core] The sight ${sight.key} cannot be read:`, err);
    return [];
  }
}

async function around(player, character) {
  return (await Promise.all([...sights.values()].map((sight) => look(sight, player, character)))).flat();
}

module.exports = { register, clear, reader: () => ({ around }) };
