// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Services = require("./services");
const Config = require("./config");
const Limiter = require("./limiter");
const Modules = require("./modules");
const Places = require("./places");
const Desks = require("./desks");
const Sights = require("./sights");
const Windows = require("./windows");
const Settings = require("./settings");
const Locale = require("./locale");
const Words = require("./words");

const RESOURCE = "rw-core";

const config = Config.load(RESOURCE, { serverName: "Our Server", locale: "en" });

Locale.set(config.locale);

for (const [name, parts] of Modules.contracts()) Services.agree(name, parts);

Exports.register("core", {
  service: Services.service,
  has: Services.has,
  provide: Services.provide,
  when: Services.when,
  config: Config.load,
  limiter: Limiter.build,
  modules: Modules.list,
  registerPlace: Places.register,
  places: Places.reader,
  registerDesk: Desks.register,
  desks: Desks.reader,
  registerWindow: Windows.register,
  windows: Windows.reader,
  registerSight: Sights.register,
  sights: Sights.reader,
  settings: Settings.reader,
  locale: Locale.of,
  isBlocked: Words.isBlocked,
  serverName: () => String(config.serverName),
});

Events.on("resourceStart", (name) => {
  if (name === RESOURCE) console.info(`[${RESOURCE}] Runenwerk is running for "${config.serverName}", locale ${Locale.current()}, time zone ${Intl.DateTimeFormat().resolvedOptions().timeZone}`);
  else Modules.remember(name);
});

Events.on("resourceStop", (name) => {
  Services.clear(name);
  Places.clear(name);
  Desks.clear(name);
  Windows.clear(name);
  Sights.clear(name);
  Config.forget(name);
  Modules.forget(name);
  Locale.forget(name);
});
