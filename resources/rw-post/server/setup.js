// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { RESOURCE } = require("./config.js");
const { Locale } = require("./util.js");
const Review = require("./review.js");

function register({ open }) {
  Core.registerDesk(RESOURCE, {
    id: "reports",
    order: 220,
    group: Locale.text("setup.desk.group"),
    name: Locale.text("setup.desk.name"),
    about: Locale.text("setup.desk.about"),
    may: Review.isAllowed,
    open,
  });
}

module.exports = { register };
