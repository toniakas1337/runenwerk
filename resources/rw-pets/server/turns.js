// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const tails = new Map();

function inTurn(key, run) {
  const before = tails.get(key) ?? Promise.resolve();
  const result = before.then(run);
  const tail = result.then(
    () => undefined,
    () => undefined,
  );
  tails.set(key, tail);
  tail.then(() => {
    if (tails.get(key) === tail) tails.delete(key);
  });
  return result;
}

module.exports = { inTurn };
