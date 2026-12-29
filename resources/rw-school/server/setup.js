// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { RESOURCE } = require("./base.js");
const { settle } = require("./validate.js");
const Places = require("./places.js");
const Staff = require("./staff.js");

const Locale = Core.locale(RESOURCE);
const DESKS = [
  { id: "study-desk", kind: "studyDesk", stem: "study" },
  { id: "exam-desk", kind: "examDesk", stem: "exam" },
];

function freeName(stem) {
  const taken = new Set(Places.list().map(({ name }) => name));
  let number = 1;
  while (taken.has(`${stem}-${number}`)) number += 1;
  return `${stem}-${number}`;
}

function register({ open }) {
  for (const { id, kind, stem } of DESKS) {
    Core.registerPlace(RESOURCE, {
      id,
      order: 50,
      group: Locale.text("setup.title"),
      name: Locale.text(`setup.${kind}.name`),
      about: Locale.text(`setup.${kind}.about`),
      may: Staff.can,
      list: () => Places.all(kind).map(({ name, place }) => ({ id: name, name, place })),
      missing: () => (Places.all(kind).length ? [] : [Locale.text(`setup.${kind}.missing`)]),
      fields: () => [{ id: "name", kind: "text", label: Locale.text("setup.label"), hint: Locale.text("setup.hint"), value: freeName(stem), max: 24 }],
      set: (player, { name }) => settle(() => Places.set(player, kind, name)),
      remove: (player, name) => settle(() => Places.remove(name)),
      open,
    });
  }
  Core.registerDesk(RESOURCE, {
    id: "school",
    order: 50,
    group: Locale.text("setup.desk.group"),
    name: Locale.text("setup.desk.name"),
    about: Locale.text("setup.desk.about"),
    may: Staff.can,
    open,
  });
}

module.exports = { register };
