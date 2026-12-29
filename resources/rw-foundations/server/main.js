// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const Errors = require("./errors");
const Shared = require("./events");
const Clock = require("./clock");

const RESOURCE = "rw-foundations";
const SERVICES = ["characters", "groups", "meta", "db", "notify", "money", "house", "jobs", "spells", "world", "pvp", "admin", "emotes", "inventory"];

const config = Core.config(RESOURCE, { services: {}, clock: { mode: "game", holdMin: 60 } });
const enabled = SERVICES.filter((name) => config.services[name] !== false);

for (const name of enabled) Core.provide(RESOURCE, name, Errors.wrap(require(`./${name}`)));
Shared.forward(enabled);

Events.on("resourceStart", (name) => {
  if (name !== RESOURCE) return;
  console.info(`[${RESOURCE}] Services from Foundations: ${enabled.join(", ")}`);
  if (Clock.start(config.clock)) console.info(`[${RESOURCE}] The world clock follows the real time of the server`);
});

Events.on("resourceStop", (name) => {
  if (name === RESOURCE) Clock.stop();
});
