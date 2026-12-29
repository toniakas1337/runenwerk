// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const QUIET_MS = 300;

let listener = () => {};
let timer = null;

function changed() {
  if (timer) return;
  timer = setTimeout(() => {
    timer = null;
    listener();
  }, QUIET_MS);
}

module.exports = {
  changed,
  onChange: (run) => {
    listener = run;
  },
};
