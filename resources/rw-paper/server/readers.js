// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { noticeMs } = require("./config.js");
const { Locale, report, plays, inform } = require("./base.js");
const Articles = require("./articles.js");
const Issues = require("./issues.js");
const Reports = require("./reports.js");
const Team = require("./team.js");

const Characters = Core.service("characters");
const Db = Core.service("db");

const greeted = new Set();

async function stateOf(characterId) {
  const [row] = await Db.query("SELECT told_number, read_number FROM rw_paper_reader WHERE character_id = ?", [characterId]);
  return { told: Number(row?.told_number) || 0, read: Number(row?.read_number) || 0 };
}

function markTold(characterId, number) {
  return Db.query(
    "INSERT INTO rw_paper_reader (character_id, told_number) VALUES (?, ?) ON DUPLICATE KEY UPDATE told_number = GREATEST(told_number, VALUES(told_number))",
    [characterId, number],
  );
}

function markRead(characterId, number) {
  return Db.query(
    `INSERT INTO rw_paper_reader (character_id, told_number, read_number) VALUES (?, ?, ?)
     ON DUPLICATE KEY UPDATE told_number = GREATEST(told_number, VALUES(told_number)), read_number = GREATEST(read_number, VALUES(read_number))`,
    [characterId, number, number],
  );
}

async function tellEveryone(issue, authors) {
  for (const { player, character } of Characters.sessions()) {
    if (!character) continue;
    if (!authors.has(character.id)) inform(player, Locale.text("paper.isOut", { number: issue.number }));
    await markTold(character.id, issue.number).catch(report);
  }
}

async function tellIssue(player, character) {
  const issue = await Issues.latest();
  if (!issue || Date.now() - issue.publishedAt > noticeMs) return;
  if ((await stateOf(character.id)).told >= issue.number) return;
  await markTold(character.id, issue.number);
  if (plays(player, character.id)) inform(player, Locale.text("paper.isOut", { number: issue.number }));
}

async function greet({ player, character }) {
  if (!character || greeted.has(character.id)) return;
  greeted.add(character.id);
  await Team.noteSeen(character.id);
  await tellIssue(player, character);
  const unseen = await Articles.countUnseen(character.id);
  if (unseen) inform(player, Locale.plural("write.toldNews", unseen));
  const waiting = Team.roleOf(character.id) ? await Articles.countWaiting() : 0;
  if (waiting) inform(player, Locale.plural("desk.toldPile", waiting));
  await Reports.greetStaff(player);
  await Team.tellStaffMember(player, await Team.vacancy());
}

async function leave(character) {
  if (!character || !greeted.delete(character.id)) return;
  await Team.noteSeen(character.id);
}

module.exports = { stateOf, markRead, tellEveryone, greet, leave };
