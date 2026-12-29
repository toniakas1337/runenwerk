// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Ui = Imports.get("hmp-ui");

const TONES = ["success", "warning", "error"];

function info(player, { title, text, kind }) {
  Ui.notify(player, { title, description: text, tone: TONES.includes(kind) ? kind : undefined });
}

async function ask(player, { title, text, yes, no }) {
  const answer = await Ui.alert(player, { title, content: text, confirmLabel: yes, cancelLabel: no, cancel: Boolean(no) });
  return answer ? answer === "confirm" : null;
}

module.exports = { info, ask };
