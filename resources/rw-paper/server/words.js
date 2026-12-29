// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { article: limits, penName, blocked, office, sections, yearsBack } = require("./config.js");
const { Locale, refuse } = require("./base.js");
const Articles = require("./articles.js");

const Characters = Core.service("characters");

const CONTROLS = /[\u0000-\u0009\u000b-\u001f\u007f-\u009f\u2028\u2029]/g;
const UNSEEN = /[\u00ad\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]/g;
const STACKED = /(\p{M}{2})\p{M}+/gu;
const PEN_NAME = /^[\p{Script=Latin}\d]+(?:[ .'’-]{1,2}[\p{Script=Latin}\d]+)*\.?$/u;
const SEPARATORS = /[ .'’-]+/g;
const PEN_NAME_MIN = 3;
const REMARK_MIN = 4;

function plain(value, max) {
  const text = typeof value === "string" ? value.slice(0, max * 2) : "";
  return text.replace(/\r\n?/g, "\n").replace(CONTROLS, " ").replace(UNSEEN, "").replace(STACKED, "$1");
}

function line(value, max) {
  return plain(value, max).replace(/\s+/g, " ").trim();
}

function paragraphs(value, max) {
  return plain(value, max).replace(/[^\S\n]+/g, " ").replace(/ ?\n ?/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
}

function sectionOf(id) {
  return sections.some((section) => section.id === id) ? id : sections[0].id;
}

function draft(data) {
  return {
    section: sectionOf(data.section),
    headline: plain(data.headline, limits.headlineMax).replace(/\n/g, " ").slice(0, limits.headlineMax),
    body: plain(data.body, limits.bodyMax).slice(0, limits.bodyMax),
    penName: penName.isAllowed ? plain(data.penName, penName.max).replace(/\n/g, " ").slice(0, penName.max) : "",
  };
}

function refuseBlocked(...texts) {
  if (texts.some((text) => Core.isBlocked(text, blocked))) refuse("write.blocked");
}

function finished(data) {
  const headline = line(data.headline, limits.headlineMax);
  const body = paragraphs(data.body, limits.bodyMax);
  if (headline.length < limits.headlineMin || headline.length > limits.headlineMax) {
    refuse("write.headlineLength", { min: limits.headlineMin, max: limits.headlineMax });
  }
  if (body.length < limits.bodyMin) refuse("write.tooShort", { min: limits.bodyMin });
  if (body.length > limits.bodyMax) refuse("write.tooLong", { max: limits.bodyMax });
  refuseBlocked(headline, body);
  return { section: sectionOf(data.section), headline, body };
}

async function penNameFor(character, value) {
  const name = line(value, penName.max).normalize("NFC");
  if (!name || !penName.isAllowed) return "";
  if (name.length < PEN_NAME_MIN || name.length > penName.max) refuse("write.penLength", { min: PEN_NAME_MIN, max: penName.max });
  if (!PEN_NAME.test(name)) refuse("write.penLetters");
  refuseBlocked(name);
  const spoken = name.replace(SEPARATORS, " ").trim();
  const [owners, namesakes] = await Promise.all([Characters.byName(name), Characters.byName(spoken)]);
  if ([...owners, ...namesakes].some(({ id }) => id !== character.id)) refuse("write.penTaken");
  if (await Articles.isPenNameTaken([name, spoken], character.id)) refuse("write.penTaken");
  return owners.length ? "" : name;
}

function reason(value) {
  const text = line(value, office.remarkMax);
  if (text.length < REMARK_MIN) refuse("remarkMissing");
  if (text.length > office.remarkMax) refuse("remarkLong", { max: office.remarkMax });
  return text;
}

function remark(value) {
  const text = reason(value);
  refuseBlocked(text);
  return text;
}

function sectionName(id) {
  const section = sections.find((entry) => entry.id === id);
  if (section?.name) return section.name;
  return Locale.table("sections.")[id] ?? id;
}

function dateline(ms) {
  const time = new Date(ms);
  const day = time.toLocaleDateString(Locale.code, { day: "numeric", month: "long" });
  return Locale.text("paper.dateline", { day, year: time.getFullYear() - yearsBack });
}

module.exports = { line, draft, finished, penNameFor, reason, remark, sectionName, dateline };
