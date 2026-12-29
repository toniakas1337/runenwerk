// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const ID = /^[a-z0-9][a-z0-9-]{0,31}$/;
const LAST = 1000;

const windows = new Map();

function register(module, window) {
  if (!ID.test(window?.id ?? "")) throw new Error(`${module} registers a window without a usable id`);
  if (typeof window.open !== "function") throw new Error(`The window ${window.id} from ${module} has no part open`);
  const key = `${module}/${window.id}`;
  windows.set(key, { ...window, key, module });
}

function clear(module) {
  for (const [key, window] of windows) if (window.module === module) windows.delete(key);
}

async function isAllowed(player, window) {
  if (typeof window.may !== "function") return true;
  try {
    return (await window.may(player)) === true;
  } catch (err) {
    console.error(`[rw-core] ${window.module} cannot say who may open the window ${window.id}:`, err);
    return false;
  }
}

function describe(window) {
  return { key: window.key, name: window.name ?? window.id, about: window.about ?? "" };
}

async function overview(player) {
  const all = [...windows.values()].sort((a, b) => (a.order ?? LAST) - (b.order ?? LAST));
  const answers = await Promise.all(all.map((window) => isAllowed(player, window)));
  return all.filter((window, index) => answers[index]).map(describe);
}

async function open(player, key) {
  const window = windows.get(key);
  if (!window || !(await isAllowed(player, window))) return false;
  await window.open(player);
  return true;
}

module.exports = { register, clear, reader: () => ({ overview, open }) };
