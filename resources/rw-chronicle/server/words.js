// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { RESOURCE } = require("./config.js");
const { Locale, logError } = require("./base.js");

const Jobs = Core.service("jobs");
const SchoolLocale = Core.locale("rw-school");

const NAMED = [
  { value: "house", names: () => Locale.table("houses.") },
  { value: "previous", names: () => Locale.table("houses.") },
  { value: "topic", names: () => SchoolLocale.table("topics.") },
  { value: "subject", names: () => SchoolLocale.table("subjects.") },
];

function readable(id) {
  const words = String(id).replace(/[_-]+/g, " ");
  return words.charAt(0).toUpperCase() + words.slice(1);
}

function findJob(id) {
  if (!Core.has("jobs")) return null;
  try {
    return Jobs.get(id);
  } catch (err) {
    logError(err);
    return null;
  }
}

function jobWords(values) {
  if (values.job === undefined) return {};
  const job = findJob(values.job);
  const name = job?.name ?? readable(values.job);
  const grade = job?.grades?.find((row) => row.grade === values.grade);
  return { job: name, grade: grade?.name ?? name };
}

function translate(values) {
  const named = NAMED.filter(({ value }) => values[value] !== undefined).map(({ value, names }) => [
    value,
    names()[values[value]] ?? readable(values[value]),
  ]);
  return { ...values, ...Object.fromEntries(named), ...jobWords(values) };
}

function describe({ module, key, values }) {
  const locale = module === RESOURCE ? Locale : Core.locale(module);
  const words = translate(values);
  const text = Number.isFinite(values.count) ? locale.plural(key, values.count, words) : locale.text(key, words);
  return text === key || text === `${key}.other` ? Locale.text("entries.faded") : text;
}

module.exports = { describe };
