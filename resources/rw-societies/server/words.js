// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { blockedWords } = require("./config.js");
const { refuse } = require("./base.js");

const HIDDEN = /[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u2069\ufeff\s]+/g;
const NAME = /^[\p{L}\p{N}][\p{L}\p{N} '’.,&-]*$/u;
const LIMITS = {
  name: [3, 32],
  hint: [0, 120],
  password: [3, 24],
  reason: [3, 160],
};

function clean(value) {
  return typeof value === "string" ? value.replace(HIDDEN, " ").trim() : "";
}

function read(value, what, [min, max] = LIMITS[what]) {
  const text = clean(value);
  const { length } = [...text];
  if (length < min || length > max) refuse(`words.${what}`, { min, max });
  if (Core.isBlocked(text, blockedWords)) refuse("words.blocked");
  return text;
}

function readName(value) {
  const name = read(value, "name");
  if (!NAME.test(name)) refuse("words.nameLetters");
  return name;
}

function isSame(a, b) {
  return a.toLowerCase() === b.toLowerCase();
}

module.exports = { LIMITS, clean, read, readName, isSame };
