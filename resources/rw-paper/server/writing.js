// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const { article: limits, sections, DAY_MS } = require("./config.js");
const { Locale, refuse } = require("./base.js");
const Articles = require("./articles.js");
const Bans = require("./bans.js");
const Log = require("./log.js");
const Team = require("./team.js");
const Words = require("./words.js");

const WITHDRAWABLE = ["submitted", "accepted"];

async function demandOwn(character, id) {
  return (await Articles.own(character.id, id)) ?? refuse("write.gone");
}

async function demandOpen(character, id) {
  const article = await demandOwn(character, id);
  if (!Articles.OPEN.includes(article.status)) refuse("write.notOpen");
  return article;
}

async function create({ player, character }) {
  const empty = await Articles.blank(character.id);
  if (empty) return { id: empty.id };
  if ((await Articles.countOpen(Log.accountOf(player))) >= limits.openMax) refuse("write.tooManyOpen", { max: limits.openMax });
  return { id: await Articles.create(character.id, Log.accountOf(player), sections[0].id) };
}

async function keep(character, data) {
  const article = await Articles.own(character.id, data.id);
  if (!article || !Articles.OPEN.includes(article.status)) return false;
  await Articles.save(article.id, Words.draft(data));
  return true;
}

async function submit(who, data) {
  const { player, character } = who;
  const article = await demandOpen(character, data.id);
  await Articles.save(article.id, Words.draft(data));
  await Bans.demandNone(player);
  const text = { ...Words.finished(data), penName: await Words.penNameFor(character, data.penName) };
  const account = Log.accountOf(player);
  if ((await Articles.countSubmissions(account, Date.now() - DAY_MS)) >= limits.perDay) refuse("write.enoughToday", { max: limits.perDay });
  await Articles.keepVersion(article, "submitted", character.id, account, text);
  await Articles.submit(article.id, text);
  await Log.write(who, "submit", { articleId: article.id });
  Team.tellTeam(Locale.text("desk.toldWaiting", { headline: text.headline }), character.id);
  return { text: Locale.text(Team.all().length ? "write.submitted" : "write.submittedNoOffice") };
}

async function withdraw(who, { id }) {
  const article = await demandOwn(who.character, id);
  if (!WITHDRAWABLE.includes(article.status)) refuse("write.tooLate");
  await Articles.settle(article.id, "draft", { isUnseen: false });
  await Log.write(who, "withdraw", { articleId: article.id });
  Team.tellTeam(Locale.text("desk.toldWithdrawn", { headline: article.headline }), who.character.id);
  return { text: Locale.text("write.withdrawn") };
}

async function discard({ character }, { id }) {
  const article = await demandOpen(character, id);
  await Articles.discard(article);
  return { id: null, text: Locale.text("write.discarded") };
}

module.exports = { create, keep, submit, withdraw, discard };
