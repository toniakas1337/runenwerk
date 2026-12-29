// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const Input = Core.service("input", ["lock", "release"]);

const RESOURCE = "rw-curfew";
const RECORD_PAGE = "fw://resources/rw-curfew/page/index.html";
const BELL_PAGE = "fw://resources/rw-curfew/page/bell.html";
const Z_INDEX = 153;
const INPUT_LOCK = "record";
const CATCH = "catch";

let record = { view: -1, isReady: false, isOpen: false, data: null };
let bell = { view: -1, isReady: false, line: null };
let isLocked = false;
let canCatch = false;

function attempt(run) {
  try {
    run();
  } catch (error) {
    console.error(`[${RESOURCE}] ${error?.stack ?? error}`);
  }
}

function lockInput(shouldLock) {
  if (shouldLock === isLocked) return;
  if (shouldLock) Input.lock(RESOURCE, INPUT_LOCK);
  else Input.release(RESOURCE, INPUT_LOCK);
  isLocked = shouldLock;
}

function pass(name, data) {
  if (record.isReady && record.isOpen) Web.emit(record.view, name, data ?? {});
}

function hide() {
  if (!record.isOpen) return;
  attempt(() => pass("rw-curfew:close"));
  record = { ...record, isOpen: false, data: null };
  attempt(() => Web.hideView(record.view));
  attempt(() => lockInput(false));
}

function close() {
  if (!record.isOpen) return;
  hide();
  attempt(() => Events.emitServer("rw-curfew:close", "{}"));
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

function createRecord() {
  record = { ...record, view: Web.createView(RECORD_PAGE, { visible: false, zIndex: Z_INDEX }) };
  Web.on(record.view, "ready", safe(() => {
    record = { ...record, isReady: true };
    if (record.data) pass("rw-curfew:open", record.data);
  }));
  Web.on(record.view, "close", safe(close));
  Web.on(record.view, "look", safe((order) => {
    if (record.isOpen) Events.emitServer("rw-curfew:look", JSON.stringify({ characterId: Number(order?.characterId) }));
  }));
}

function open(data) {
  if (record.view < 0) createRecord();
  record = { ...record, isOpen: true, data };
  lockInput(true);
  Web.showView(record.view);
  Web.focusView(record.view);
  pass("rw-curfew:open", data);
}

function ring() {
  if (!bell.isReady || !bell.line) return;
  Web.showView(bell.view);
  Web.emit(bell.view, "rw-curfew:bell", bell.line);
  bell = { ...bell, line: null };
}

function takeBell(line) {
  if (bell.view < 0) {
    bell = { ...bell, view: Web.createView(BELL_PAGE, { visible: false }) };
    Web.on(bell.view, "ready", safe(() => {
      bell = { ...bell, isReady: true };
      ring();
    }));
    Web.on(bell.view, "silent", safe(() => Web.hideView(bell.view)));
  }
  bell = { ...bell, line };
  ring();
}

function reportState() {
  Events.emit("rw-curfew:state", { canCatch });
}

Events.on("rw-curfew:open", safe(open));
Events.on("rw-curfew:sheet", safe((data) => pass("rw-curfew:sheet", data)));
Events.on("rw-curfew:close", safe(hide));
Events.on("rw-curfew:bell", safe(takeBell));
Events.on("rw-curfew:rights", safe((data) => {
  canCatch = data?.canCatch === true;
  reportState();
}));
Events.on("rw-curfew:query", safe(reportState));
Events.on("rw-curfew:act", safe((data) => {
  if (data?.action === CATCH) Events.emitServer("rw-curfew:catch", "{}");
}));
Events.on("resourceStop", (name) => {
  if (name && name !== RESOURCE) return;
  hide();
  if (bell.view >= 0) attempt(() => Web.hideView(bell.view));
  canCatch = false;
  attempt(reportState);
});

Events.emitServer("rw-curfew:ready", "{}");
