// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const fs = require("node:fs");
const path = require("node:path");
const { RESOURCE } = require("./config.js");

function fileOf(name) {
  return path.join(process.cwd(), "data", `${RESOURCE}-${name}.json`);
}

function load(name, empty) {
  const file = fileOf(name);
  if (!fs.existsSync(file)) return empty;
  try {
    return { ...empty, ...JSON.parse(fs.readFileSync(file, "utf8")) };
  } catch (err) {
    const aside = `${file}.broken-${Date.now()}`;
    fs.renameSync(file, aside);
    console.error(`[${RESOURCE}] ${file} is not readable and was put aside as ${aside}: ${err.message}`);
    return empty;
  }
}

function save(name, data) {
  const file = fileOf(name);
  const draft = `${file}.new`;
  try {
    fs.writeFileSync(draft, `${JSON.stringify(data, null, 1)}\n`);
    fs.renameSync(draft, file);
  } catch (err) {
    fs.rmSync(draft, { force: true });
    throw err;
  }
}

module.exports = { fileOf, load, save };
