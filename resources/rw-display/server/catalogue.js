// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const { RESOURCE, isPath } = require("./config.js");
const { report } = require("./base.js");

const KEY = "rw-display-reader";
const AT_ONCE = 25;
const PAUSE_MS = 40;

let reading = null;

function pause() {
  return new Promise((done) => {
    setTimeout(done, PAUSE_MS);
  });
}

function readPath(id) {
  let object = null;
  try {
    object = WorldObject.create(KEY, id, { x: 0, y: 0, z: 0 });
    return object?.modelPath ?? "";
  } catch (err) {
    report(err);
    return "";
  } finally {
    object?.destroy();
  }
}

async function readAll() {
  const paths = new Set();
  for (let id = 0; id < WorldObject.modelCount; id += 1) {
    const path = readPath(id);
    if (isPath(path)) paths.add(path);
    if (id % AT_ONCE === AT_ONCE - 1) await pause();
  }
  console.info(`[${RESOURCE}] The catalogue of the game knows ${paths.size} models`);
  return [...paths].sort((a, b) => a.localeCompare(b));
}

function list() {
  reading ??= readAll().catch((err) => {
    reading = null;
    throw err;
  });
  return reading;
}

module.exports = { list };
