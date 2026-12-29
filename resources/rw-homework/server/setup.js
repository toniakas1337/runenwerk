// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { RESOURCE } = require("./config.js");
const { Locale } = require("./base.js");
const Subjects = require("./subjects.js");

function register({ open }) {
  Core.registerDesk(RESOURCE, {
    id: "homework",
    order: 60,
    group: Locale.text("setup.desk.group"),
    name: Locale.text("setup.desk.name"),
    about: Locale.text("setup.desk.about"),
    may: Subjects.isStaff,
    open,
  });
}

module.exports = { register };
