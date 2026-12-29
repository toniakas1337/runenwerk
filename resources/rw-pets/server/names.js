// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { name: settings } = require("./config.js");
const { refuse } = require("./base.js");

const DAY_MS = 86400000;
const LETTERS = /^\p{Script=Latin}+(?:[ '’-]\p{Script=Latin}+)*$/u;
const LONGEST_INPUT = 200;

function read(value) {
  const name = String(value ?? "").slice(0, LONGEST_INPUT).normalize("NFC").replace(/\s+/g, " ").trim();
  const length = [...name].length;
  if (length < settings.min || length > settings.max) refuse("name.length", { min: settings.min, max: settings.max });
  if (!LETTERS.test(name)) refuse("name.letters");
  if (Core.isBlocked(name, settings.blocked)) refuse("name.blocked");
  return name;
}

function daysLeft({ renamedAt }) {
  return Math.max(0, Math.ceil((renamedAt + settings.renameDays * DAY_MS - Date.now()) / DAY_MS));
}

module.exports = { read, daysLeft };
