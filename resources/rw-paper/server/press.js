// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { RESOURCE, issue: limits, fee } = require("./config.js");
const { Locale, paper, report, refuse, refuseCount, tell, announce, namesOf } = require("./base.js");
const Articles = require("./articles.js");
const Issues = require("./issues.js");
const Log = require("./log.js");
const Readers = require("./readers.js");
const Reports = require("./reports.js");
const Team = require("./team.js");
const Windows = require("./windows.js");
const Words = require("./words.js");

const Chronicle = Core.service("chronicle", ["add"]);
const Money = Core.service("money", ["account", "credit", "transaction", "discard"]);

const HOUR_MS = 3600000;
const EXCERPT_MAX = 220;
const RETRACTABLE = ["submitted", "returned", "accepted", "printed"];

function stampOf(articles) {
  return articles.map(({ id, revision }) => `${id}.${revision}`).join("-");
}

async function waitMs() {
  const last = await Issues.newest();
  return last ? Math.max(0, last.publishedAt + limits.pauseMs - Date.now()) : 0;
}

async function typeset(articles) {
  const nameOf = await namesOf(articles.map(({ characterId }) => characterId));
  return articles.map(({ id, characterId, penName, section, headline, body }) => ({
    articleId: id, section, sectionName: Words.sectionName(section), headline, body, byline: penName || nameOf(characterId),
  }));
}

async function draftIssue(articles) {
  const last = await Issues.newest();
  const now = Date.now();
  return { number: (last?.number ?? 0) + 1, ...paper, dateline: Words.dateline(now), publishedAt: now, articles: await typeset(articles) };
}

async function preview() {
  const issue = await Issues.planned();
  const articles = await Articles.placed(issue.id);
  if (!articles.length) refuse("plan.empty");
  return { ...(await draftIssue(articles)), id: null, retracted: 0 };
}

function excerpt(body) {
  const [start] = body.split("\n");
  if (start.length <= EXCERPT_MAX) return start;
  const cut = start.slice(0, EXCERPT_MAX);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(" "), EXCERPT_MAX / 2))} …`;
}

async function closeEarlier(reference) {
  const earlier = await Money.transaction(reference);
  return earlier?.status === "pending" ? Money.discard(reference, "The fee was not finished") : earlier;
}

async function pay(issue, article, turn = 1) {
  const reference = `${RESOURCE}:fee:${article.id}${turn > 1 ? `:${turn}` : ""}`;
  const earlier = await closeEarlier(reference);
  if (earlier?.status === "failed") return pay(issue, article, turn + 1);
  if (earlier) return earlier.status === "completed";
  const account = await Money.account(article.characterId);
  await Money.credit(account.id, fee.amount, { module: RESOURCE, reference, memo: Locale.text("fee.memo", { number: issue.number }) });
  return true;
}

async function reward(issue, article, isPaid) {
  const hasFee = isPaid && Core.has("money") && (await pay(issue, article));
  if (Core.has("chronicle")) {
    await Chronicle.add(article.characterId, {
      module: RESOURCE,
      kind: "paper",
      key: "chronicle.firstArticle",
      values: { name: issue.name },
      mark: "firstArticle",
      visibility: article.penName ? "private" : "public",
    });
  }
  const text = Locale.text("write.toldPrinted", { headline: article.headline, number: issue.number });
  tell(article.characterId, hasFee ? `${text} ${Locale.plural("fee.paid", fee.amount)}` : text, "success");
}

async function settle(issue) {
  await Articles.markPrinted(issue.id);
  const articles = (await Articles.ofIssue(issue.id)).filter(({ status }) => status === "printed");
  const earned = new Map();
  let hasFailed = false;
  for (const article of articles) {
    const count = earned.get(article.characterId) ?? 0;
    earned.set(article.characterId, count + 1);
    try {
      await reward(issue, article, fee.amount > 0 && count < fee.articlesPerAuthor);
    } catch (err) {
      hasFailed = true;
      report(err);
    }
  }
  if (!hasFailed) await Issues.markSettled(issue.id);
  return articles;
}

function announcePublished({ id, number, name, motto, dateline, publishedAt, articles }) {
  announce("published", {
    issueId: id, number, name, motto, dateline, publishedAt,
    articles: articles.map((piece, index) => ({
      articleId: piece.articleId, position: index + 1, section: piece.section, sectionName: piece.sectionName, headline: piece.headline, byline: piece.byline, excerpt: excerpt(piece.body),
    })),
  });
}

async function publish(who, { stamp }) {
  if (!Team.canPublish(who.character.id)) refuse("office.notChief");
  const planned = await Issues.planned();
  const articles = await Articles.placed(planned.id);
  if (articles.length < limits.articlesMin) refuseCount("plan.tooFew", limits.articlesMin);
  if (stampOf(articles) !== stamp) refuse("plan.changed");
  const wait = await waitMs();
  if (wait) refuseCount("plan.tooSoon", Math.ceil(wait / HOUR_MS));
  const issue = { ...(await draftIssue(articles)), id: planned.id };
  await Issues.layOut(issue.id, issue.articles);
  if (!(await Issues.publish(issue.id, issue))) refuse("plan.changed");
  await Articles.markPrinted(issue.id);
  await Log.write(who, "publish", { issueId: issue.id });
  announcePublished(issue);
  const authors = new Set((await settle(issue)).map(({ characterId }) => characterId));
  await Readers.tellEveryone(issue, authors);
  return { text: Locale.text("plan.published", { number: issue.number }) };
}

async function catchUp() {
  for (const issue of await Issues.unsettled()) await settle(issue);
}

async function retractPrinted(article, reason) {
  await Issues.retractArticle(article.issueId, article.id);
  await Articles.retract(article.id, reason);
  const { number } = await Issues.get(article.issueId);
  Windows.closeReaders(article.issueId);
  announce("retracted", { scope: "article", issueId: article.issueId, number, articleId: article.id, at: Date.now() });
  if ((await Issues.prints(article.issueId)).some(({ isRetracted }) => !isRetracted)) return;
  await Issues.retract(article.issueId);
  announce("retracted", { scope: "issue", issueId: article.issueId, number, articleId: null, at: Date.now() });
}

async function retractArticle(who, { id, reason: given }) {
  await Team.demand(who.player, "texts");
  const article = await Articles.get(id);
  if (!article || !RETRACTABLE.includes(article.status)) refuse("texts.gone");
  const reason = Words.reason(given);
  if (article.status === "printed") await retractPrinted(article, reason);
  else await Articles.settle(article.id, "retracted", { remark: reason });
  await Reports.close(article.id, "removed");
  await Log.write(who, "retract-article", { articleId: article.id, issueId: article.issueId, reason });
  tell(article.characterId, Locale.text("write.toldRetracted", { headline: article.headline }), "warning");
  return { id: article.id, text: Locale.text("texts.retracted") };
}

async function retractIssue(who, { id, reason: given }) {
  await Team.demand(who.player, "texts");
  const issue = await Issues.get(id);
  if (issue?.status !== "published") refuse("issues.gone");
  const reason = Words.reason(given);
  const articles = (await Articles.ofIssue(issue.id)).filter(({ status }) => status === "printed");
  await Issues.retract(issue.id);
  Windows.closeReaders(issue.id);
  announce("retracted", { scope: "issue", issueId: issue.id, number: issue.number, articleId: null, at: Date.now() });
  for (const article of articles) {
    await Articles.retract(article.id, reason);
    await Reports.close(article.id, "removed");
  }
  await Log.write(who, "retract-issue", { issueId: issue.id, reason });
  Team.tellTeam(Locale.text("issues.toldRetracted", { number: issue.number }));
  return { id: null, text: Locale.text("issues.retracted", { number: issue.number }) };
}

module.exports = { stampOf, waitMs, preview, publish, catchUp, retractArticle, retractIssue };
