// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { RESOURCE } = require("./config.js");
const { Locale, Refusal } = require("./base.js");
const Counters = require("./counters.js");
const Sight = require("./sight.js");
const Views = require("./views.js");

const PERSON = "character";
const JOB = "job:";
const TITLE_MAX = 32;
const NAME_MAX = 80;

async function settle(run) {
  try {
    return { text: await run() };
  } catch (err) {
    if (err instanceof Refusal) return { error: err.message };
    throw err;
  }
}

async function list() {
  const counters = Counters.all();
  const owners = await Counters.ownerNames(counters);
  return counters.map(({ id, title, place }) => ({ id, name: title, note: owners.get(id), place }));
}

function fields() {
  const owners = [...Counters.jobs().map(({ id, name }) => ({ id: `${JOB}${id}`, name })), { id: PERSON, name: Locale.text("setup.person") }];
  return [
    { id: "title", kind: "text", label: Locale.text("setup.label"), value: "", max: TITLE_MAX },
    { id: "owner", kind: "choice", label: Locale.text("setup.owner"), value: owners[0].id, options: owners },
    { id: "name", kind: "text", label: Locale.text("setup.personName"), hint: Locale.text("setup.personHint"), value: "", max: NAME_MAX, only: { field: "owner", value: PERSON } },
  ];
}

function readOrder({ title, owner, name }) {
  if (owner === PERSON) return { title, kind: PERSON, owner: name };
  return { title, kind: "job", owner: String(owner ?? "").slice(JOB.length) };
}

function register({ create, remove, open }) {
  Sight.register();
  Core.registerPlace(RESOURCE, {
    id: "counter",
    order: 70,
    group: Locale.text("setup.title"),
    name: Locale.text("setup.name"),
    about: Locale.text("setup.about"),
    may: Views.mayManage,
    list,
    count: () => Counters.all().length,
    missing: () => (Counters.all().length ? [] : [Locale.text("setup.missing")]),
    fields,
    set: (player, values) => settle(() => create(player, readOrder(values))),
    remove: (player, id) => settle(() => remove(player, { id })),
    open,
  });
  Core.registerDesk(RESOURCE, {
    id: "counters",
    order: 70,
    group: Locale.text("setup.desk.group"),
    name: Locale.text("setup.desk.name"),
    about: Locale.text("setup.desk.about"),
    may: Views.mayManage,
    open,
  });
}

module.exports = { register };
