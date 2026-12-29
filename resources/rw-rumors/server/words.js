// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { length, blockedWords, blocksLinks, talk } = require("./config.js");
const { Refusal, Locale, refuse } = require("./base.js");

const INPUT_MAX = 4000;
const CONTROLS = /[\u0000-\u0009\u000b-\u001f\u007f-\u009f\u2028\u2029]/g;
const UNSEEN = /[\u00ad\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]/g;
const STACKED_MARKS = /(\p{M})\p{M}{2,}/gu;
const LINK = /https?:|www\.|discord\.gg|\b[\w-]+\.(?:com|net|org|de|at|ch|gg|io|tv|me)\b/i;
const GAP = "…";
const HASH_PRIME = 16777619;
const HASH_START = 2166136261;
const HASH_RANGE = 2 ** 32;

function clean(value) {
  const text = typeof value === "string" ? value.slice(0, INPUT_MAX) : "";
  return text.normalize("NFC").replace(/\r\n?/g, "\n").replace(CONTROLS, " ").replace(UNSEEN, "").replace(STACKED_MARKS, "$1");
}

function readLine(value) {
  return clean(value).replace(/\s+/g, " ").trim();
}

function readBody(value) {
  return clean(value).replace(/[^\S\n]+/g, " ").replace(/ ?\n ?/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
}

function check(text) {
  if (blocksLinks && LINK.test(text)) refuse("words.link");
  if (Core.isBlocked(text, blockedWords)) refuse("words.blocked");
}

function demand(text, max) {
  if (!text) refuse("words.empty");
  if (text.length > max) refuse("words.tooLong", { max });
  return text;
}

function readText({ title, text }, kind) {
  const body = demand(kind === "rumor" ? readLine(text) : readBody(text), length[kind]);
  const heading = kind === "notice" ? demand(readLine(title), length.title) : "";
  check(`${heading}\n${body}`);
  return { title: heading, body };
}

function readReason(value) {
  const reason = readLine(value);
  if (reason.length < 3 || reason.length > length.reason) throw new Refusal(Locale.text("staff.badReason", { max: length.reason }));
  return reason;
}

function chance(seed, index) {
  let hash = HASH_START;
  for (const sign of `${seed}:${index}:${seed * 31 + index}`) hash = Math.imul(hash ^ sign.codePointAt(0), HASH_PRIME) >>> 0;
  hash = Math.imul(hash ^ (hash >>> 15), HASH_PRIME) >>> 0;
  return (hash ^ (hash >>> 13)) >>> 0;
}

function blur(text, seed, loss) {
  if (!loss) return text;
  const words = text.split(" ");
  const kept = words.map((word, index) => (chance(seed, index) / HASH_RANGE < loss ? GAP : word));
  return kept.filter((word, index) => word !== GAP || kept[index - 1] !== GAP).join(" ");
}

function capLoss(loss) {
  return Math.min(talk.lossMax, loss);
}

module.exports = { readLine, readText, readReason, blur, capLoss };
