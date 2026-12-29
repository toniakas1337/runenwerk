// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { RESOURCE } = require("./config.js");
const Tournament = require("./tournament.js");

function list() {
  if (!Tournament.isSignup() && !Tournament.isRunning()) return [];
  const { title, place } = Tournament.read();
  return [{ id: "evening", name: title, place, live: Tournament.isSignup() ? "signup" : "evening" }];
}

function register() {
  Core.registerSight(RESOURCE, { id: "evening", kind: "event", list });
}

module.exports = { register };
