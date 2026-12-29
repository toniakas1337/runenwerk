// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const Display = Core.service("display", ["open", "update", "close"]);

const RESOURCE = "rw-arrival";
const DONE_MS = 1900;

let isStaged = false;
let doneTimer = null;

function answer(word) {
  Events.emitServer(`${RESOURCE}:wand`, JSON.stringify({ answer: word }));
}

function report(error) {
  console.error(`[${RESOURCE}] ${error?.stack ?? error}`);
}

function leave() {
  isStaged = false;
  answer("no");
}

function giveWay() {
  isStaged = false;
  answer("notShown");
}

function readScene({ title, name, text, note, price, cash, action }) {
  return {
    owner: RESOURCE,
    title,
    goods: [{ id: "wand", item: "wand", name, text, note, price, max: 1, takesLess: true, action }],
    money: { cash },
    onBuy: () => answer("yes"),
    onClose: leave,
    onFail: giveWay,
  };
}

function show(data) {
  hide();
  try {
    isStaged = Core.has("display") && Display.open(readScene(data)) === true;
  } catch (error) {
    report(error);
    isStaged = false;
  }
  answer(isStaged ? "shown" : "notShown");
}

function hide() {
  clearTimeout(doneTimer);
  if (!isStaged) return;
  isStaged = false;
  try {
    Display.close(RESOURCE);
  } catch (error) {
    report(error);
  }
}

function finish({ text }) {
  if (!isStaged) return;
  Display.update(RESOURCE, { text });
  doneTimer = setTimeout(hide, DONE_MS);
}

Events.on(`${RESOURCE}:wand`, show);
Events.on(`${RESOURCE}:wandBought`, finish);
Events.on(`${RESOURCE}:wandOver`, hide);
Events.on("resourceStop", (name) => {
  if (!name || name === RESOURCE) hide();
});
