// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const Input = Core.service("input", ["lock", "release"]);

const RESOURCE = "rw-library";
const Z_INDEX = 141;

function attempt(run) {
  try {
    run();
  } catch (error) {
    console.error(`[${RESOURCE}] ${error?.stack ?? error}`);
  }
}

function setUpWindow({ page, prefix, inputLock, toServer, passedOn, keep }) {
  let view = -1;
  let isReady = false;
  let isOpen = false;
  let isLocked = false;
  let opening = null;

  function lockInput(wanted) {
    if (wanted === isLocked) return;
    if (wanted) Input.lock(RESOURCE, inputLock);
    else Input.release(RESOURCE, inputLock);
    isLocked = wanted;
  }

  function pass(name, data) {
    if (isReady && isOpen) Web.emit(view, `${prefix}:${name}`, data ?? {});
  }

  function hide() {
    if (!isOpen) return;
    attempt(() => pass("close"));
    isOpen = false;
    opening = null;
    attempt(() => Web.hideView(view));
    attempt(() => lockInput(false));
  }

  function close() {
    if (!isOpen) return;
    hide();
    attempt(() => Events.emitServer(`${prefix}:close`, "{}"));
  }

  function safe(run) {
    return (...values) => {
      try {
        run(...values);
      } catch (error) {
        console.error(`[${RESOURCE}] ${error?.stack ?? error}`);
        close();
      }
    };
  }

  function send(name) {
    return safe((data) => {
      if (isOpen && data && typeof data === "object") Events.emitServer(`${prefix}:${name}`, JSON.stringify(data));
    });
  }

  function createView() {
    view = Web.createView(`fw://resources/${RESOURCE}/page/${page}`, { visible: false, zIndex: Z_INDEX });
    Web.on(view, "ready", safe(() => {
      isReady = true;
      if (opening) pass("open", opening);
    }));
    Web.on(view, "close", safe(close));
    for (const name of toServer) Web.on(view, name, send(name));
  }

  function open(data) {
    if (view < 0) createView();
    opening = data;
    if (!isOpen) {
      isOpen = true;
      lockInput(true);
      Web.showView(view);
      Web.focusView(view);
    }
    pass("open", data);
  }

  function update(data) {
    if (!isOpen) return;
    if (keep) opening = keep(opening, data);
    pass("state", data);
  }

  Events.on(`${prefix}:open`, safe(open));
  Events.on(`${prefix}:state`, safe(update));
  for (const name of passedOn) Events.on(`${prefix}:${name}`, safe((data) => pass(name, data)));
  Events.on(`${prefix}:close`, safe(hide));
  Events.on("resourceStop", (name) => {
    if (!name || name === RESOURCE) hide();
  });
}

setUpWindow({
  page: "index.html",
  prefix: RESOURCE,
  inputLock: "library",
  toServer: ["do", "answer"],
  passedOn: ["beat", "verdict", "ended", "settled"],
  keep: (opening, { view }) => ({ ...opening, view }),
});

setUpWindow({ page: "books.html", prefix: `${RESOURCE}:books`, inputLock: "books", toServer: ["do"], passedOn: ["refusal"] });
