// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { RESOURCE } = require("./config.js");
const { Locale } = require("./base.js");
const Staff = require("./staff.js");
const Ties = require("./ties.js");

function register({ open }) {
  Ties.register();
  Core.registerDesk(RESOURCE, {
    id: "societies",
    order: 240,
    group: Locale.text("setup.desk.group"),
    name: Locale.text("setup.desk.name"),
    about: Locale.text("setup.desk.about"),
    may: (player) => Staff.can(player, "see"),
    open,
  });
}

module.exports = { register };
