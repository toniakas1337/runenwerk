// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { Refusal, readText, demand } = require("./validate.js");
const Log = require("./log.js");

const RESOURCE = "rw-panel";
const OWNER = "staff";
const MODULE_MAX = 60;
const ID_MAX = 200;

const Locale = Core.locale(RESOURCE);
const Registry = Core.settings();

function readTarget(data) {
  const gone = Locale.text("settings.gone");
  return { module: demand(readText(data.module, 1, MODULE_MAX), gone), id: demand(readText(data.id, 1, ID_MAX), gone) };
}

function show(value) {
  if (typeof value === "boolean") return Locale.text(value ? "switch.on" : "switch.off");
  return value === "" ? Locale.text("settings.empty") : String(value);
}

async function readModules() {
  return { what: "settings", modules: Registry.modules(), textMax: Registry.textMax };
}

async function readSettings(player, data) {
  const module = readText(data.module, 1, MODULE_MAX);
  const settings = module ? Registry.read(module) : [];
  return { what: "setting-list", module: data.module, settings: settings ?? [], isBroken: settings === null };
}

async function readWords() {
  return { what: "setting-words", words: Locale.table("settings.words."), modules: Locale.table("settings.modules.") };
}

async function finish(player, action, { module, id }, { error, before, value }) {
  if (error) throw new Refusal(Locale.text(`settings.${error}`));
  await Log.write(player, action, null, Locale.text("settings.log", { module, id, before: show(before), value: show(value) }));
  return Locale.text(action === "setting-reset" ? "settings.reset" : "settings.saved");
}

async function setSetting({ player, data }) {
  const target = readTarget(data);
  return finish(player, "setting-set", target, Registry.set(target.module, target.id, data.value));
}

async function resetSetting({ player, data }) {
  const target = readTarget(data);
  return finish(player, "setting-reset", target, Registry.reset(target.module, target.id));
}

const SETTINGS = new Map([
  ["setting-set", { permission: OWNER, run: setSetting }],
  ["setting-reset", { permission: OWNER, run: resetSetting }],
]);

module.exports = { SETTINGS, OWNER, readModules, readSettings, readWords };
