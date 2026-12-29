// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Config = require("./config");

const HIDDEN_MODULES = new Set(["rw-core", "rw-db", "rw-discord", "rw-foundations"]);
const HIDDEN_PARTS = /key|secret|token|passw|webhook|url|channel|guild|socket|credential|endpoint|dsn|clientid|appid/i;
const HIDDEN_WORDS = new Set(["id", "ids", "host", "hosts", "hostname", "port", "ports", "ip", "address", "database", "user", "username", "login", "auth"]);
const SEALED = new Set(["rw-paper/penName/editorsSeeAuthor", "rw-paper/permissions", "rw-rumors/permissions", "rw-societies/permissions"]);
const HIDDEN_VALUES =/:\/\/|^\d{15,}$/;
const WORDS = /[A-Z]?[a-z]+|[A-Z]+(?![a-z])/g;
const TEXT_MAX = 200;
const KINDS = { number: "number", string: "text", boolean: "switch" };

function isHiddenName(name) {
  const words = (name.match(WORDS) ?? []).map((word) => word.toLowerCase());
  return HIDDEN_PARTS.test(name) || words.some((word) => HIDDEN_WORDS.has(word));
}

function isHiddenValue(value) {
  if (Array.isArray(value)) return value.some(isHiddenValue);
  return typeof value === "string" && HIDDEN_VALUES.test(value);
}

function isSealed(module, path) {
  return path.some((name, index) => SEALED.has([module, ...path.slice(0, index + 1)].join("/")));
}

function isGroup(value) {
  return Config.isObject(value) && Object.keys(value).length > 0;
}

function pick(tree, path) {
  return path.reduce((branch, name) => (Config.isObject(branch) && Object.hasOwn(branch, name) ? branch[name] : undefined), tree);
}

function listPaths(defaults, before = []) {
  return Object.entries(defaults).flatMap(([name, value]) => {
    if (isHiddenName(name)) return [];
    const path = [...before, name];
    return isGroup(value) ? listPaths(value, path) : [{ path, preset: value }];
  });
}

function show(value) {
  if (Array.isArray(value)) return value.some((entry) => entry !== null && typeof entry === "object") ? { count: value.length } : { items: value.map(String) };
  return Config.isObject(value) ? { count: Object.keys(value).length } : value;
}

function isSame(a, b) {
  return JSON.stringify(a) === JSON.stringify(b);
}

function listSettings(module) {
  const known = HIDDEN_MODULES.has(module) ? null : Config.recall(module);
  if (!known) return [];
  const current = Config.merge(known.defaults, Config.readOwn(module));
  return listPaths(known.defaults)
    .filter(({ path }) => !isSealed(module, path))
    .map(({ path, preset }) => ({ path, preset, value: pick(current, path), running: pick(known.running, path) }))
    .filter(({ preset, value, running }) => ![preset, value, running].some(isHiddenValue));
}

function describe({ path, preset, value, running }) {
  return {
    id: path.join("/"),
    path,
    kind: KINDS[typeof preset] ?? "list",
    preset: show(preset),
    value: show(value),
    isChanged: !isSame(preset, value),
    isWaiting: !isSame(value, running),
  };
}

function read(module) {
  try {
    return listSettings(module).map(describe);
  } catch (err) {
    console.error(`[rw-core] The settings of ${module} cannot be read: ${err.message}`);
    return null;
  }
}

function summarize(module) {
  const settings = read(module);
  if (!settings) return { module, total: 0, changed: 0, isWaiting: false, isBroken: true };
  return { module, total: settings.length, changed: settings.filter((setting) => setting.isChanged).length, isWaiting: settings.some((setting) => setting.isWaiting) };
}

function modules() {
  return Config.modules()
    .filter((module) => !HIDDEN_MODULES.has(module))
    .map(summarize)
    .filter((entry) => entry.total > 0 || entry.isBroken);
}

function fits(kind, value) {
  if (kind === "number") return Number.isFinite(value);
  if (kind === "switch") return typeof value === "boolean";
  return kind === "text" && typeof value === "string" && value.length <= TEXT_MAX && !/[\u0000-\u001f\u007f]/.test(value) && !isHiddenValue(value);
}

function put(own, [name, ...rest], value) {
  if (!rest.length) return { ...own, [name]: value };
  return { ...own, [name]: put(Config.isObject(own[name]) ? own[name] : {}, rest, value) };
}

function drop(own, [name, ...rest]) {
  if (!Object.hasOwn(own, name)) return own;
  const { [name]: inner, ...others } = own;
  const left = rest.length && Config.isObject(inner) ? drop(inner, rest) : {};
  return Object.keys(left).length ? { ...own, [name]: left } : others;
}

function change(module, id, choose) {
  try {
    const setting = listSettings(module).find(({ path }) => path.join("/") === id);
    if (!setting) return { error: "gone" };
    const value = choose(setting);
    if (!fits(KINDS[typeof setting.preset], value)) return { error: "type" };
    const own = Config.readOwn(module);
    Config.writeOwn(module, value === setting.preset ? drop(own, setting.path) : put(own, setting.path, value));
    return { before: setting.value, value };
  } catch (err) {
    console.error(`[rw-core] The setting ${id} of ${module} cannot be written: ${err.message}`);
    return { error: "failed" };
  }
}

function set(module, id, value) {
  return change(module, id, () => value);
}

function reset(module, id) {
  return change(module, id, ({ preset }) => preset);
}

module.exports = { reader: () => ({ modules, read, set, reset, textMax: TEXT_MAX }) };
