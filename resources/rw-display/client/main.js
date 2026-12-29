// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const Scene = require("./scene.js");
const Stage = require("./stage.js");
const Watch = require("./watch.js");
const Workshop = require("./workshop.js");

const Input = Core.service("input", ["lock", "release"]);

const RESOURCE = "rw-display";
const STAGE_PAGE = `fw://resources/${RESOURCE}/page/index.html`;
const MODELS_PAGE = `fw://resources/${RESOURCE}/page/models.html`;
const STAGE_Z = 141;
const MODELS_Z = 152;
const LOCAL_ORDERS = ["show", "nearby"];

const stagePage = { view: -1, isReady: false, isShown: false, lock: "stage" };
const modelsPage = { view: -1, isReady: false, isShown: false, lock: "models" };

let setup = null;
let opening = null;
let isDimmed = true;

function attempt(run) {
  return Scene.risk(run);
}

function safe(run) {
  return (...values) => attempt(() => run(...values));
}

function tell(name, data = {}) {
  Events.emitServer(`${RESOURCE}:${name}`, JSON.stringify(data));
}

function pass(page, name, data) {
  if (page.isReady && page.view >= 0) Web.emit(page.view, `${RESOURCE}:${name}`, data ?? {});
}

function focus(page, wanted) {
  if (wanted === page.isShown) return;
  page.isShown = wanted;
  if (wanted) {
    Input.lock(RESOURCE, page.lock);
    Web.showView(page.view);
    Web.focusView(page.view);
    return;
  }
  attempt(() => Web.hideView(page.view));
  attempt(() => Input.release(RESOURCE, page.lock));
}

function shine(at) {
  if (at && setup.settings.light) {
    isDimmed = false;
    tell("light", { x: Math.round(at.x), y: Math.round(at.y), z: Math.round(at.z) });
  } else if (!at && !isDimmed) {
    isDimmed = true;
    tell("dark");
  }
}

function modelFor(item, look) {
  const { models } = setup;
  return models[`${item}:${look}`] ?? models[item] ?? setup.fallback;
}

function takeSetup(data) {
  const { locale, texts, settings, models } = data;
  setup = { locale, texts, settings, models, fallback: { path: settings.fallback } };
  Scene.prepare(settings);
  pass(stagePage, "setup", { locale, texts });
  Stage.redress();
}

function openStage(session) {
  if (!setup?.settings.enabled || !stagePage.isReady || modelsPage.isShown) return false;
  return Stage.open(session);
}

function hideModels() {
  opening = null;
  attempt(() => pass(modelsPage, "close"));
  focus(modelsPage, false);
  Workshop.end();
}

function closeModels() {
  if (!modelsPage.isShown) return;
  hideModels();
  tell("close");
}

function openModels(data) {
  if (modelsPage.view < 0) createModels();
  Stage.leave("models");
  const canShow = Workshop.begin(closeModels);
  opening = { ...data, canShow };
  focus(modelsPage, true);
  pass(modelsPage, "open", opening);
}

function updateModels(data) {
  if (!opening) return;
  opening = { ...opening, view: data.view };
  pass(modelsPage, "state", data);
}

function serveModels(order) {
  if (!modelsPage.isShown || !order || typeof order !== "object") return;
  if (!LOCAL_ORDERS.includes(order.action)) {
    tell("do", order);
    return;
  }
  if (order.action === "nearby") pass(modelsPage, "nearby", { found: attempt(Workshop.nearby) ?? [] });
  else pass(modelsPage, "shown", { ticket: order.ticket, ...(attempt(() => Workshop.show(order.model)) ?? { isShown: false }) });
}

function createStage() {
  stagePage.view = Web.createView(STAGE_PAGE, { visible: false, zIndex: STAGE_Z });
  Web.on(stagePage.view, "ready", safe(() => {
    stagePage.isReady = true;
    if (setup) pass(stagePage, "setup", { locale: setup.locale, texts: setup.texts });
    Stage.resend();
  }));
  Web.on(stagePage.view, "do", safe(Stage.act));
  Web.on(stagePage.view, "close", safe(() => Stage.leave("asked")));
}

function createModels() {
  modelsPage.view = Web.createView(MODELS_PAGE, { visible: false, zIndex: MODELS_Z });
  Web.on(modelsPage.view, "ready", safe(() => {
    modelsPage.isReady = true;
    if (opening) pass(modelsPage, "open", opening);
  }));
  Web.on(modelsPage.view, "do", safe(serveModels));
  Web.on(modelsPage.view, "close", safe(closeModels));
}

function interrupt(reason) {
  Stage.leave(reason);
  closeModels();
}

Stage.setUp({
  out: { pass: (name, data) => pass(stagePage, name, data), focus: (wanted) => focus(stagePage, wanted), light: shine },
  models: modelFor,
});

Events.on(`${RESOURCE}:setup`, safe(takeSetup));
Events.on(`${RESOURCE}:models`, safe(openModels));
Events.on(`${RESOURCE}:state`, safe(updateModels));
Events.on(`${RESOURCE}:found`, safe((data) => opening && pass(modelsPage, "found", data)));
Events.on(`${RESOURCE}:settled`, safe((data) => pass(modelsPage, "settled", data)));
Events.on(`${RESOURCE}:close`, safe(() => modelsPage.isShown && hideModels()));

Events.on("rw-combat:condition", safe((data) => data?.kind === "downed" && interrupt("downed")));
Events.on("rw-duel:state", safe((data) => Watch.noteDuel(data?.state) && interrupt("duel")));
Events.on("rw-travel:depart", safe(() => interrupt("travel")));
Events.on("rw-arrival:hat", safe(() => interrupt("hat")));
Events.on("localDowned", safe(() => interrupt("downed")));
Events.on("spellHit", safe((...hit) => hit[4] === true && interrupt("hit")));
Events.on("resourceStop", (name) => {
  if (!name || name === RESOURCE) interrupt("stop");
  else Stage.close(name);
});

attempt(createStage);
Core.provide(RESOURCE, "display", { open: openStage, update: Stage.update, settle: Stage.settle, close: Stage.close, isOpen: Stage.isOpen });
tell("ready");
attempt(() => Events.emit("rw-duel:query", {}));
