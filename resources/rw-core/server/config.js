// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const fs = require("node:fs");
const path = require("node:path");

const loaded = new Map();

function isObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function merge(preset, own) {
  if (own === undefined) return preset;
  if (!isObject(preset) || !isObject(own)) return own;
  const merged = Object.entries(own).map(([name, value]) => [name, merge(preset[name], value)]);
  return Object.fromEntries([...Object.entries(preset), ...merged]);
}

function fileOf(module) {
  return path.join(process.cwd(), "data", `${module}.json`);
}

function readOwn(module) {
  const file = fileOf(module);
  if (!fs.existsSync(file)) return {};
  const own = JSON.parse(fs.readFileSync(file, "utf8"));
  if (!isObject(own)) throw new Error(`${file} must contain an object`);
  return own;
}

function writeOwn(module, own) {
  const file = fileOf(module);
  const draft = `${file}.new`;
  const mode = fs.existsSync(file) ? fs.statSync(file).mode : undefined;
  try {
    fs.writeFileSync(draft, `${JSON.stringify(own, null, 2)}\n`);
    if (mode !== undefined) fs.chmodSync(draft, mode);
    fs.renameSync(draft, file);
  } catch (err) {
    fs.rmSync(draft, { force: true });
    throw err;
  }
}

function load(module, defaults = {}) {
  const running = merge(defaults, readOwn(module));
  const before = loaded.get(module);
  loaded.set(module, { defaults: merge(before?.defaults ?? {}, defaults), running: merge(before?.running ?? {}, running) });
  return running;
}

function modules() {
  return [...loaded.keys()].sort();
}

function recall(module) {
  return loaded.get(module) ?? null;
}

function forget(module) {
  loaded.delete(module);
}

module.exports = { load, isObject, merge, readOwn, writeOwn, modules, recall, forget };
