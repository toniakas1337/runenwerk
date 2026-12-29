// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

function build({ amount, windowMs }) {
  const windows = new Map();

  function allow(who) {
    const now = Date.now();
    const state = windows.get(who);
    const count = state && now < state.until ? state.count + 1 : 1;
    windows.set(who, { count, until: count === 1 ? now + windowMs : state.until });
    return count <= amount;
  }

  return { allow, forget: (who) => windows.delete(who) };
}

module.exports = { build };
