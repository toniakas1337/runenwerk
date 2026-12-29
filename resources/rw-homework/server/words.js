// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { essay, teacher, blocked } = require("./config.js");
const { refuse } = require("./base.js");

const HIDDEN = /[\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]+/g;
const CONTROLS = /[\u0000-\u0009\u000b-\u001f\u007f-\u009f\u2028\u2029]+/g;
const SPACES = /[ \u00a0]+/g;
const GAPS = /\s*\n\s*\n\s*/g;
const REASON_MIN = 5;
const REASON_MAX = 200;

function strip(value) {
  return typeof value === "string" ? value.replace(/\r\n?/g, "\n").replace(HIDDEN, "").replace(CONTROLS, " ") : "";
}

function cleanLine(value) {
  return strip(value).replace(/\s+/g, " ").trim();
}

function cleanText(value) {
  return strip(value).replace(SPACES, " ").replace(GAPS, "\n\n").trim();
}

function refuseBlocked(text) {
  if (Core.isBlocked(text, blocked)) refuse("words.blocked");
}

function readDraft(value) {
  return strip(value).slice(0, essay.max);
}

function readEssay(value) {
  const text = cleanText(value);
  if (text.length < essay.min) refuse("words.essayShort", { min: essay.min });
  if (text.length > essay.max) refuse("words.essayLong", { max: essay.max });
  refuseBlocked(text);
  return text;
}

function readShort(value, max) {
  const text = cleanLine(value);
  if (text.length > max) refuse("words.tooLong", { max });
  refuseBlocked(text);
  return text;
}

function readReason(value) {
  const text = readShort(value, REASON_MAX);
  if (text.length < REASON_MIN) refuse("words.reason", { min: REASON_MIN });
  return text;
}

module.exports = {
  cleanText,
  readDraft,
  readEssay,
  readReason,
  readQuestion: (value) => readShort(value, teacher.questionMax),
  readRemark: (value) => readShort(value, teacher.remarkMax),
};
