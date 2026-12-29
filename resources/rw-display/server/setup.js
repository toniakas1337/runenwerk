// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { RESOURCE } = require("./config.js");
const { Locale, may } = require("./base.js");

function register(open) {
  Core.registerDesk(RESOURCE, {
    id: "models",
    order: 290,
    group: Locale.text("setup.desk.group"),
    name: Locale.text("setup.desk.name"),
    about: Locale.text("setup.desk.about"),
    may,
    open,
  });
}

module.exports = { register };
