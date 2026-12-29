// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const Config = require("./config.js");
const { Locale, paper, namesOf } = require("./base.js");
const Articles = require("./articles.js");
const Bans = require("./bans.js");
const Desk = require("./desk.js");
const Issues = require("./issues.js");
const Log = require("./log.js");
const Near = require("./near.js");
const Press = require("./press.js");
const Readers = require("./readers.js");
const Reports = require("./reports.js");
const Stands = require("./stands.js");
const Team = require("./team.js");
const Words = require("./words.js");

const Characters = Core.service("characters");

const HOUR_MS = 3600000;
const LIMITS = {
  article: Config.article,
  penName: Config.penName,
  remarkMax: Config.office.remarkMax,
  standTitle: Stands.TITLE,
};
const WITH_AUTHOR = ["submitted", "accepted"];

function codes() {
  return { locale: Locale.code, texts: Locale.table("page.") };
}

function sectionsFor(rights) {
  return [
    "issues",
    "mine",
    ...(rights.isEditor ? ["desk", "plan"] : []),
    ...(rights.isEditor || rights.canAppoint || rights.canDismissChief ? ["office"] : []),
    ...(rights.canModerate ? ["texts"] : []),
    ...(rights.canStands ? ["stands"] : []),
  ];
}

function row({ id, headline, section, status, isUnseen, changedAt, submittedAt }) {
  return { id, headline, sectionName: Words.sectionName(section), status, isUnseen, changedAt, submittedAt };
}

function signature(article, nameOf) {
  if (!article.penName) return { byline: nameOf(article.characterId), author: "" };
  return { byline: article.penName, author: Config.penName.editorsSeeAuthor ? nameOf(article.characterId) : "" };
}

async function issuesView({ player, character, rights, window }) {
  const [list, state, reported] = await Promise.all([Issues.list(rights.canModerate), Readers.stateOf(character.id), Reports.by(Log.accountOf(player))]);
  const chosen = list.find(({ id }) => id === window.id) ?? list[0] ?? null;
  const pieces = chosen ? await Issues.prints(chosen.id) : [];
  return {
    issues: list.map(({ id, number, name, dateline, status }) => ({ id, number, name, dateline, isRetracted: status === "retracted", isNew: status === "published" && number > state.read })),
    issue: chosen && {
      id: chosen.id,
      number: chosen.number,
      isRetracted: chosen.status === "retracted",
      articles: pieces.map(({ articleId, headline, byline, sectionName, isRetracted }) => ({ id: articleId, headline, byline, sectionName, isRetracted, isReported: reported.has(articleId) })),
    },
  };
}

async function mineView({ character, window }) {
  const list = await Articles.ofCharacter(character.id);
  const chosen = await Articles.own(character.id, window.id ?? list[0]?.id);
  return {
    articles: list.map(row),
    article: chosen && {
      ...row(chosen),
      section: chosen.section,
      body: chosen.body,
      penName: chosen.penName,
      remark: chosen.remark,
      isCorrected: chosen.isCorrected,
      issueNumber: chosen.status === "printed" ? (await Issues.get(chosen.issueId))?.number ?? null : null,
    },
    writer: character.name,
  };
}

async function deskView({ player, character, window }) {
  const who = { player, character };
  const list = [...(await Articles.waiting()), ...(await Articles.accepted())];
  const nameOf = await namesOf(list.map(({ characterId }) => characterId));
  const found = await Articles.get(window.id ?? list[0]?.id);
  const chosen = found && WITH_AUTHOR.includes(found.status) ? found : null;
  return {
    articles: list.map((article) => ({ ...row(article), ...signature(article, nameOf), isPlaced: article.issueId !== null })),
    article: chosen && {
      ...row(chosen),
      ...signature(chosen, await namesOf([chosen.characterId])),
      section: chosen.section,
      body: chosen.body,
      revision: chosen.revision,
      isCorrected: chosen.isCorrected,
      isOwn: Desk.isOwn(who, chosen),
      canAccept: Desk.mayAccept(who, chosen),
    },
  };
}

async function planView({ character }) {
  const issue = await Issues.planned();
  const [placed, accepted, last, wait] = await Promise.all([Articles.placed(issue.id), Articles.accepted(), Issues.newest(), Press.waitMs()]);
  const nameOf = await namesOf(accepted.map(({ characterId }) => characterId));
  const show = (article) => ({ ...row(article), ...signature(article, nameOf), length: article.body.length });
  return {
    number: (last?.number ?? 0) + 1,
    placed: placed.map(show),
    free: accepted.filter(({ issueId }) => issueId === null).map(show),
    stamp: Press.stampOf(placed),
    waitHours: Math.ceil(wait / HOUR_MS),
    min: Config.issue.articlesMin,
    max: Config.issue.articlesMax,
    fee: Core.has("money") ? Config.fee : { amount: 0, articlesPerAuthor: 0 },
    hasChief: Team.chief() !== null,
    isStandingIn: Team.isStandingIn(character.id),
  };
}

async function officeView({ player, character }) {
  const members = Team.all();
  const nameOf = await namesOf(members.map(({ id }) => id));
  const team = members.map(({ id, role, since, seenAt }) => ({
    id, role, since, name: nameOf(id), isSelf: id === character.id, isHere: Characters.playerOf(id) !== null, seenAt,
  }));
  return {
    team,
    near: Near.people(player, character.id).filter((name) => !team.some((member) => member.name === name)),
    editorsMax: Config.office.editorsMax,
    deputyAfterDays: Config.office.deputyAfterDays,
    daysAway: Math.floor(Team.absentMs() / Config.DAY_MS),
  };
}

async function textDetail(id, account) {
  const article = await Articles.get(id);
  const versions = article ? await Articles.versions(article.id) : [];
  if (!versions.length) return null;
  const [latest] = versions;
  const [log, reports, ban] = await Promise.all([Log.ofArticle(article.id), article.accountId === account ? [] : Reports.about(article.id), Bans.of(article.accountId)]);
  const nameOf = await namesOf([article, ...versions, ...log, ...reports].map(({ characterId }) => characterId));
  return {
    ...row(article),
    headline: latest.headline,
    penName: latest.penName,
    sectionName: Words.sectionName(latest.section),
    remark: article.remark,
    author: nameOf(article.characterId),
    accountId: article.accountId,
    ban,
    versions: versions.map(({ kind, characterId, accountId, headline, body, at }) => ({ kind, name: nameOf(characterId), accountId, headline, body, at })),
    reports: reports.map(({ characterId, reason, at }) => ({ name: nameOf(characterId), reason, at })),
    log: log.map(({ at, action, characterId, reason }) => ({ at, action, reason, name: nameOf(characterId) })),
  };
}

async function textsView({ player, window }) {
  const account = Log.accountOf(player);
  const people = window.search ? await Characters.byName(window.search) : [];
  const [reported, list] = await Promise.all([window.search ? [] : Reports.open(account), Articles.search(window.search, people.map(({ id }) => id))]);
  const nameOf = await namesOf([...reported, ...list].map(({ characterId }) => characterId));
  return {
    search: window.search,
    reported: reported.map(({ id, characterId, headline, penName, count }) => ({ id, headline, penName, count, author: nameOf(characterId) })),
    articles: list.map((article) => ({ ...row(article), penName: article.penName, author: nameOf(article.characterId) })),
    article: await textDetail(window.id ?? reported[0]?.id ?? list[0]?.id, account),
  };
}

function standsView({ window }) {
  const stands = Stands.all().map(({ id, title, place }) => ({ id, title, area: place.area }));
  return { stands, stand: stands.find(({ id }) => id === window.id) ?? null, max: Config.stands.limit };
}

const VIEWS = { issues: issuesView, mine: mineView, desk: deskView, plan: planView, office: officeView, texts: textsView, stands: standsView };

async function read(player, character, window) {
  const rights = await Team.rights(player, character);
  const allowed = sectionsFor(rights);
  const section = allowed.includes(window.section) ? window.section : "issues";
  const [data, unseen] = await Promise.all([VIEWS[section]({ player, character, rights, window }), Articles.countUnseen(character.id)]);
  if (section === "mine" && unseen) await Articles.markSeen(character.id);
  return {
    section,
    allowed,
    rights,
    unseen: section === "mine" ? 0 : unseen,
    waiting: rights.isEditor ? await Articles.countWaiting() : 0,
    reported: rights.canModerate ? await Reports.countOpen(Log.accountOf(player)) : 0,
    paper: { name: paper.name, isShownOutside: Config.isShownOutside },
    sections: Config.sections.map(({ id }) => ({ id, name: Words.sectionName(id) })),
    limits: LIMITS,
    data,
  };
}

function printed({ number, name, motto, dateline }, id, articles, notes = {}) {
  return {
    id, number, name, motto, dateline,
    isPreview: id === null,
    isRetracted: false,
    retracted: articles.filter(({ isRetracted }) => isRetracted).length,
    articles: articles.filter(({ isRetracted }) => !isRetracted).map(({ section, sectionName, headline, body, byline }) => ({ section, sectionName, headline, body, byline })),
    ...notes,
  };
}

async function gazette(issue) {
  return printed(issue, issue.id, await Issues.prints(issue.id));
}

async function preview() {
  const issue = await Press.preview();
  return printed(issue, null, issue.articles);
}

module.exports = { codes, read, gazette, preview };
