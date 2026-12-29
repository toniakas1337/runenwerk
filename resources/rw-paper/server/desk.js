// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const { office, issue: limits } = require("./config.js");
const { Locale, refuse, tell } = require("./base.js");
const Articles = require("./articles.js");
const Bans = require("./bans.js");
const Issues = require("./issues.js");
const Log = require("./log.js");
const Team = require("./team.js");
const Words = require("./words.js");

const IN_HAND = ["submitted", "accepted"];

async function demandText(character, { id, revision }) {
  Team.demandEditor(character);
  const article = await Articles.get(id);
  if (!article || !IN_HAND.includes(article.status)) refuse("desk.gone");
  if (article.revision !== revision) refuse("desk.changed");
  return article;
}

function isOwn({ player, character }, article) {
  return article.characterId === character.id || article.accountId === Log.accountOf(player);
}

function mayAccept(who, article) {
  if (!isOwn(who, article)) return true;
  return office.chiefAcceptsOwn && Team.canPublish(who.character.id);
}

async function correct(who, data) {
  const article = await demandText(who.character, data);
  if (!mayAccept(who, article)) refuse("desk.own");
  await Bans.demandNone(who.player);
  const text = { ...Words.finished(data), penName: article.penName };
  await Articles.keepVersion(article, "corrected", who.character.id, Log.accountOf(who.player), text);
  await Articles.correct(article.id, text);
  await Log.write(who, "correct", { articleId: article.id });
  return { text: Locale.text(article.status === "accepted" ? "desk.correctedAgain" : "desk.corrected") };
}

async function accept(who, data) {
  const article = await demandText(who.character, data);
  if (article.status !== "submitted") refuse("desk.gone");
  if (!mayAccept(who, article)) refuse("desk.own");
  await Articles.settle(article.id, "accepted");
  await Log.write(who, "accept", { articleId: article.id });
  if (article.characterId !== who.character.id) tell(article.characterId, Locale.text("write.toldAccepted", { headline: article.headline }), "success");
  return { id: null, text: Locale.text("desk.accepted") };
}

async function sendBack(who, data) {
  const article = await demandText(who.character, data);
  await Bans.demandNone(who.player);
  const remark = Words.remark(data.remark);
  await Articles.settle(article.id, "returned", { remark });
  await Log.write(who, "return", { articleId: article.id, reason: remark });
  tell(article.characterId, Locale.text("write.toldReturned", { headline: article.headline }), "warning");
  return { id: null, text: Locale.text("desk.returned") };
}

async function reorder(ids, issueId) {
  for (const [index, id] of ids.entries()) await Articles.place(id, issueId, index + 1);
}

async function place(who, { id }) {
  Team.demandEditor(who.character);
  const issue = await Issues.planned();
  const placed = (await Articles.placed(issue.id)).map((article) => article.id);
  const article = await Articles.get(id);
  if (article?.status !== "accepted") refuse("desk.gone");
  if (placed.includes(id)) return {};
  if (placed.length >= limits.articlesMax) refuse("plan.full", { max: limits.articlesMax });
  await reorder([...placed, id], issue.id);
  return {};
}

async function unplace(who, { id }) {
  Team.demandEditor(who.character);
  const issue = await Issues.planned();
  const placed = (await Articles.placed(issue.id)).map((article) => article.id);
  if (!placed.includes(id)) return {};
  await Articles.place(id, null, null);
  await reorder(placed.filter((other) => other !== id), issue.id);
  return {};
}

async function move(who, { id, step }) {
  Team.demandEditor(who.character);
  const issue = await Issues.planned();
  const placed = (await Articles.placed(issue.id)).map((article) => article.id);
  const from = placed.indexOf(id);
  const to = from + (step === 1 ? 1 : -1);
  if (from < 0 || to < 0 || to >= placed.length) return {};
  const rest = placed.filter((other) => other !== id);
  await reorder([...rest.slice(0, to), id, ...rest.slice(to)], issue.id);
  return {};
}

module.exports = { isOwn, mayAccept, correct, accept, sendBack, place, unplace, move };
