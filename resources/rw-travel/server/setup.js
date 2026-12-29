// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { RESOURCE } = require("./config.js");
const { Locale, Refusal } = require("./base.js");
const Places = require("./places.js");
const Sight = require("./sight.js");
const Views = require("./views.js");

const ENOUGH = 2;
const TITLE_MAX = 32;

async function settle(run) {
  try {
    return { text: await run() };
  } catch (err) {
    if (err instanceof Refusal) return { error: err.message };
    throw err;
  }
}

function placesOf(kind) {
  return Places.all().filter((place) => place.kind === kind);
}

function shortage(kind) {
  const count = placesOf(kind).length;
  if (count >= ENOUGH) return [];
  return [Locale.text(`setup.${kind}.${count ? "onlyOne" : "missing"}`)];
}

function missingLine() {
  const stops = placesOf(Places.STOP);
  return stops.length >= ENOUGH && !stops.some(({ id }) => Places.linesFrom(id).length) ? [Locale.text("setup.stop.noLine")] : [];
}

function noteOf({ id, kind, isKnown }) {
  if (kind === Places.FIREPLACE) return Locale.text(isKnown ? "setup.fireplace.known" : "setup.fireplace.hidden");
  const targets = Places.linesFrom(id).map(({ to }) => to.title);
  return targets.length ? Locale.text("setup.stop.lines", { titles: targets.join(", ") }) : Locale.text("setup.stop.alone");
}

function registerKind(kind, { remove, open }, { fields = [], missing }) {
  const title = { id: "title", kind: "text", label: Locale.text("setup.label"), value: "", max: TITLE_MAX };
  const turned = { id: "isTurned", kind: "switch", label: Locale.text("setup.turned"), value: true };
  Core.registerPlace(RESOURCE, {
    id: kind,
    order: 80,
    group: Locale.text("setup.title"),
    name: Locale.text(`setup.${kind}.name`),
    about: Locale.text(`setup.${kind}.about`),
    may: Views.mayManage,
    list: () => placesOf(kind).map((place) => ({ id: place.id, name: place.title, note: noteOf(place), place: place.spot })),
    missing,
    fields: () => [title, ...fields, turned],
    set: (player, values) => settle(() => Places.create(player, { ...values, kind })),
    remove: (player, id) => settle(() => remove(player, { id })),
    open,
  });
}

function register(actions) {
  Sight.register();
  registerKind(Places.FIREPLACE, actions, {
    fields: [{ id: "isKnown", kind: "switch", label: Locale.text("setup.fireplace.toAll"), value: false }],
    missing: () => shortage(Places.FIREPLACE),
  });
  registerKind(Places.STOP, actions, { missing: () => [...shortage(Places.STOP), ...missingLine()] });
  Core.registerDesk(RESOURCE, {
    id: "journeys",
    order: 80,
    group: Locale.text("setup.desk.group"),
    name: Locale.text("setup.desk.name"),
    about: Locale.text("setup.desk.about"),
    may: Views.mayManage,
    open: actions.open,
  });
}

module.exports = { register };
