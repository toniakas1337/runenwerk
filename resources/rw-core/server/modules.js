// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const fs = require("node:fs");
const path = require("node:path");
const Services = require("./services");

const QUIET_MS = 4000;

const known = new Map();
let check = null;

function read(name) {
  const file = path.join(process.cwd(), "resources", name, "package.json");
  if (!fs.existsSync(file)) return null;
  const manifest = JSON.parse(fs.readFileSync(file, "utf8"));
  if (!manifest.runenwerk) return null;
  const { provides = {}, requires = [], optional = [] } = manifest.runenwerk;
  return { name, version: manifest.version, provides: Object.keys(provides), contract: provides, requires, optional };
}

function contracts() {
  const found = [];
  for (const name of fs.readdirSync(path.join(process.cwd(), "resources"))) {
    try {
      const info = read(name);
      if (info) found.push(...Object.entries(info.contract));
    } catch (err) {
      console.error(`[rw-core] The manifest of ${name} cannot be read: ${err.message}`);
    }
  }
  return found;
}

function verify() {
  const origins = Services.origins();
  for (const info of known.values()) {
    for (const service of info.requires) {
      if (!origins.has(service)) console.error(`[rw-core] ${info.name} requires the service ${service}, but no running module provides it`);
    }
    for (const service of info.provides) {
      if (origins.get(service) !== info.name) console.error(`[rw-core] ${info.name} announced the service ${service}, but did not register it`);
      const missing = Services.gaps(service);
      if (missing.length) console.error(`[rw-core] The service ${service} from ${info.name} lacks: ${missing.join(", ")}`);
    }
  }
  for (const entry of Services.pending()) {
    console.error(`[rw-core] ${entry.module} is still waiting for ${entry.missing.join(", ")} and is not set up`);
  }
  console.info(`[rw-core] ${known.size} modules, ${origins.size} services: ${[...origins.keys()].sort().join(", ")}`);
}

function remember(name) {
  const info = read(name);
  if (!info) return;
  known.set(name, info);
  clearTimeout(check);
  check = setTimeout(verify, QUIET_MS);
}

function forget(name) {
  known.delete(name);
}

function list() {
  const origins = Services.origins();
  return [...known.values()].map((info) => ({
    name: info.name,
    version: info.version,
    provides: info.provides,
    requires: info.requires,
    optional: info.optional,
    missing: info.requires.filter((service) => !origins.has(service)),
  }));
}

module.exports = { remember, forget, list, contracts };
