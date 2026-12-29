// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const { logError } = require("./base.js");

const lines = new Map();
let open = null;
const ready = new Promise((resolve) => {
  open = resolve;
});

function inOrder(characterId, task) {
  const next = (lines.get(characterId) ?? ready).then(task).catch(logError);
  lines.set(characterId, next);
  next.then(() => {
    if (lines.get(characterId) === next) lines.delete(characterId);
  });
}

module.exports = { inOrder, start: () => open() };
