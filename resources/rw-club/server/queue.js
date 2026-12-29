// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

let open = null;
let line = new Promise((resolve) => {
  open = resolve;
});

function inLine(task) {
  const next = line.then(task);
  line = next.catch(() => {});
  return next;
}

module.exports = { inLine, start: () => open() };
