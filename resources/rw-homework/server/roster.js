// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const Characters = Core.service("characters");
const Groups = Core.service("groups", ["has"]);
const School = Core.service("school");
const { exemptGroups } = require("./config.js");
const { Locale, logError, accountOf, tell, formatDate } = require("./base.js");
const Detention = require("./detention.js");
const Subjects = require("./subjects.js");
const Tasks = require("./tasks.js");
const Works = require("./works.js");

const CLASSES = 7;
const RECENT = 40;

async function classOf(characterId) {
  const year = await School.year(characterId);
  return Number.isInteger(year) && year >= 1 && year <= CLASSES ? year : null;
}

async function isExempt(player, characterId) {
  if (Core.has("groups")) {
    const answers = await Promise.all(exemptGroups.map((group) => Groups.has(player, group)));
    if (answers.includes(true)) return true;
  }
  return Subjects.teachesAny(characterId);
}

async function giveTo(player, characterId) {
  const now = Date.now();
  const year = await classOf(characterId);
  if (year === null || (await isExempt(player, characterId))) return [];
  const student = { characterId, account: accountOf(player) };
  const fresh = [];
  for (const task of (await Tasks.running(now)).filter((entry) => entry.class === year)) {
    if (await Works.give(task.id, student, now)) fresh.push(task);
  }
  return fresh;
}

function describeFresh(fresh) {
  if (fresh.length > 1) return Locale.plural("notice.several", fresh.length, { date: formatDate(fresh[0].dueAt) });
  return Locale.text("notice.fresh", { subject: Subjects.nameOf(fresh[0].subject), date: formatDate(fresh[0].dueAt) });
}

async function update(player, characterId) {
  const fresh = await giveTo(player, characterId);
  if (fresh.length) tell(characterId, describeFresh(fresh), "success");
}

async function handOut() {
  for (const { player, character } of Characters.sessions()) {
    if (character) await update(player, character.id).catch(logError);
  }
}

function countNews(works) {
  const unseen = works.filter(({ isSeen }) => !isSeen);
  return { graded: unseen.filter(({ status }) => status === "graded").length, missed: unseen.filter(({ status }) => status === "missed").length };
}

async function welcome(player, characterId) {
  await giveTo(player, characterId);
  const works = await Works.ofCharacter(characterId, RECENT);
  const open = works.filter(({ status }) => status === "open").length;
  const { graded, missed } = countNews(works);
  const texts = [
    open ? Locale.plural("notice.open", open) : "",
    graded ? Locale.plural("notice.graded", graded) : "",
    missed ? Locale.plural("notice.missed", missed) : "",
    (await Detention.openOf([characterId])).length ? Locale.text("notice.detention") : "",
  ].filter(Boolean);
  if (texts.length) tell(characterId, texts.join(" "), missed ? "warning" : "success");
}

module.exports = { classOf, giveTo, update, handOut, welcome };
