// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const SETTINGS_RUNE = 10;

let settingModules = [];
let settingWords = new Map();
let moduleNames = new Map();
let settingTextMax = 0;
let chosenModule = "";
let settingView = null;
let modulesSnapshot = "";
let settingsSnapshot = "";

function sayWord(word) {
  if (settingWords.has(word)) return settingWords.get(word);
  const plain = word.replace(/[_-]/g, " ").replace(/([a-z])([A-Z])/g, "$1 $2").trim();
  return plain ? plain[0].toUpperCase() + plain.slice(1).toLowerCase() : word;
}

function settingName({ path }) {
  return sayWord(path[path.length - 1]);
}

function settingGroup({ path }) {
  return path.length > 1 ? path.slice(0, -1).map(sayWord).join(" · ") : t("settings.general");
}

function moduleName(module) {
  return moduleNames.get(module) ?? module;
}

function settingValue({ kind }, value) {
  if (kind === "switch") return t(value ? "settings.on" : "settings.off");
  if (kind === "number") return formatSettingNumber(value);
  if (kind === "list") return plural("settings.entries", value.items?.length ?? value.count);
  return value === "" ? t("settings.empty") : value;
}

function describeSetting(setting) {
  if (setting.kind === "list") return [setting.value.items?.join(", "), t("settings.fixed")].filter(Boolean).join(" · ");
  const preset = setting.isChanged ? t("settings.preset", { value: settingValue(setting, setting.preset) }) : "";
  return [preset, setting.isWaiting ? t("settings.waiting") : ""].filter(Boolean).join(" · ");
}

function buildSetting(setting) {
  const line = { id: `setting-${setting.id}`, name: settingName(setting), remark: describeSetting(setting), value: settingValue(setting, setting.value) };
  const row = setting.kind === "list" ? buildLine(line) : buildEntry(line, () => openSetting(setting));
  row.title = setting.id;
  row.classList.toggle("changed", setting.isChanged);
  return row;
}

function matchesSetting(setting, word) {
  return [settingName(setting), settingGroup(setting), setting.id].some((text) => text.toLowerCase().includes(word));
}

function buildSettings() {
  if (settingView.isBroken) return [build("p", "place-missing", t("settings.broken"))];
  const word = byId("setting-search").value.trim().toLowerCase();
  const found = settingView.settings.filter((setting) => !word || matchesSetting(setting, word));
  const groups = [...new Set(found.map(settingGroup))];
  if (!found.length) return [build("p", "page-empty", t("settings.noMatch"))];
  return groups.flatMap((group) => [build("h3", "page-sub", group), ...found.filter((setting) => settingGroup(setting) === group).map(buildSetting)]);
}

function chooseModule(module) {
  if (module !== chosenModule) {
    chosenModule = module;
    settingView = null;
    settingsSnapshot = "";
    byId("setting-search").value = "";
    byId("setting-list").scrollTop = 0;
  }
  drawModules();
  drawSettings();
  request("setting-list", { module });
}

function buildModule({ module, changed, isBroken }) {
  const value = isBroken ? t("settings.brokenShort") : changed ? plural("settings.changed", changed) : "";
  const entry = buildEntry({ id: `module-${module}`, name: moduleName(module), value, isCurrent: module === chosenModule }, () => chooseModule(module));
  entry.classList.toggle("wanting", isBroken === true);
  return entry;
}

function drawModules() {
  const sorted = [...settingModules].sort((a, b) => moduleName(a.module).localeCompare(moduleName(b.module), textCode));
  refill(byId("setting-modules"), sorted.map(buildModule));
}

function drawSettings() {
  writePageHead(byId("setting-head"), chosenModule ? moduleName(chosenModule) : "");
  byId("setting-head").hidden = !chosenModule;
  byId("setting-search-field").hidden = !settingView || settingView.isBroken;
  byId("setting-list").classList.toggle("idle", !chosenModule);
  if (settingView) refill(byId("setting-list"), buildSettings());
  else byId("setting-list").replaceChildren(...(chosenModule ? [] : buildIdlePage(SETTINGS_RUNE, t(settingModules.length ? "settings.choose" : "settings.none"))));
}

walkByArrows(byId("setting-modules"), ".entry");
walkByArrows(byId("setting-list"), "button.entry");
softenEdges(byId("setting-modules"));
softenEdges(byId("setting-list"));
byId("setting-search").addEventListener("input", () => {
  byId("setting-list").scrollTop = 0;
  drawSettings();
});
byId("setting-restart").addEventListener("click", () => openSection("server"));

receivers["setting-words"] = (data) => {
  settingWords = new Map(Object.entries(data.words));
  moduleNames = new Map(Object.entries(data.modules));
  drawModules();
  drawSettings();
};
receivers.settings = (data) => {
  const snapshot = JSON.stringify(data.modules);
  settingTextMax = data.textMax;
  if (snapshot === modulesSnapshot) return;
  modulesSnapshot = snapshot;
  settingModules = data.modules;
  drawModules();
  if (!chosenModule) drawSettings();
};
receivers["setting-list"] = (data) => {
  const snapshot = JSON.stringify(data);
  if (data.module !== chosenModule || snapshot === settingsSnapshot) return;
  settingsSnapshot = snapshot;
  settingView = data;
  drawSettings();
};
entrances.settings = () => {
  if (!settingWords.size) request("setting-words");
  drawModules();
  drawSettings();
};
refreshers.settings = () => {
  request("settings");
  if (chosenModule) request("setting-list", { module: chosenModule });
};
