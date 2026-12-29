// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const fs = require("node:fs");
const path = require("node:path");

const CORE = "rw-core";
const FALLBACK = "en";
const CODE = /^[a-z]{2,3}(-[A-Za-z0-9]{2,8})?$/;
const SLOT = /\{(\w+)\}/g;
const MODULE = /^[a-z0-9][a-z0-9-]*$/;

const tables = new Map();
const reported = new Set();
let code = FALLBACK;
let forms = new Intl.PluralRules(FALLBACK);

function isObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function flatten(tree, prefix = "") {
  return Object.entries(tree).flatMap(([name, value]) =>
    isObject(value) ? flatten(value, `${prefix}${name}.`) : [[`${prefix}${name}`, String(value)]],
  );
}

function read(file) {
  if (!fs.existsSync(file)) return [];
  try {
    const tree = JSON.parse(fs.readFileSync(file, "utf8"));
    if (!isObject(tree)) throw new Error("not an object");
    return flatten(tree);
  } catch (err) {
    console.error(`[rw-core] The language file ${file} cannot be read: ${err.message}`);
    return [];
  }
}

function load(module) {
  const own = (locale) => path.join(process.cwd(), "resources", module, "locales", `${locale}.json`);
  const fromServer = path.join(process.cwd(), "data", "locales", code, `${module}.json`);
  return Object.fromEntries([...read(own(FALLBACK)), ...(code === FALLBACK ? [] : read(own(code))), ...read(fromServer)]);
}

function get(module) {
  if (!tables.has(module)) tables.set(module, load(module));
  return tables.get(module);
}

function fill(template, values) {
  return template.replace(SLOT, (slot, name) => (values[name] === undefined ? slot : String(values[name])));
}

function text(module, key, values = {}) {
  const template = get(module)[key];
  if (template !== undefined) return fill(template, values);
  const mark = `${module}:${key}`;
  if (!reported.has(mark)) {
    reported.add(mark);
    console.warn(`[rw-core] Text is missing in the locale ${code}: ${mark}`);
  }
  return key;
}

function plural(module, key, count, values = {}) {
  const form = `${key}.${forms.select(count)}`;
  const chosen = get(module)[form] === undefined ? `${key}.other` : form;
  return text(module, chosen, { ...values, count });
}

function table(module, prefix = "") {
  const hits = [...Object.entries(get(CORE)), ...Object.entries(get(module))].filter(([name]) => name.startsWith(prefix));
  return Object.fromEntries(hits.map(([name, value]) => [name.slice(prefix.length), value]));
}

function set(locale) {
  if (typeof locale !== "string" || !CODE.test(locale)) {
    console.warn(`[rw-core] The locale "${locale}" is not a valid code, staying with ${FALLBACK}`);
    return;
  }
  try {
    forms = new Intl.PluralRules(locale);
  } catch {
    console.warn(`[rw-core] The system does not know the locale "${locale}", staying with ${FALLBACK}`);
    return;
  }
  code = locale;
  tables.clear();
}

function forget(module) {
  tables.delete(module);
}

function of(module) {
  if (typeof module !== "string" || !MODULE.test(module)) throw new Error(`"${module}" is not a module name`);
  return {
    code,
    text: (key, values) => text(module, key, values),
    plural: (key, count, values) => plural(module, key, count, values),
    table: (prefix) => table(module, prefix),
  };
}

module.exports = { of, set, forget, current: () => code };
