// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const { office } = require("./config.js");
const { refuse } = require("./base.js");
const Desk = require("./desk.js");
const Issues = require("./issues.js");
const Press = require("./press.js");
const Readers = require("./readers.js");
const Reports = require("./reports.js");
const Stands = require("./stands.js");
const Team = require("./team.js");
const Views = require("./views.js");
const Windows = require("./windows.js");
const Words = require("./words.js");
const Writing = require("./writing.js");

const SECTIONS = ["issues", "mine", "desk", "plan", "office", "texts", "stands"];

function turn({ player }, { section, id }) {
  if (!SECTIONS.includes(section)) return {};
  Windows.update(player, { section, search: "", reading: null });
  return { id: Number.isSafeInteger(id) ? id : null };
}

function choose(who, { id }) {
  return { id: Number.isSafeInteger(id) ? id : null };
}

function search({ player }, { text }) {
  Windows.update(player, { search: Words.line(text, office.remarkMax).slice(0, 80) });
  return { id: null };
}

async function openIssue(character, id) {
  const issue = (id ? await Issues.get(id) : await Issues.latest()) ?? refuse("issues.none");
  if (issue.status !== "published") refuse("issues.gone");
  await Readers.markRead(character.id, issue.number);
  return Views.gazette(issue);
}

async function read({ player, character }, { id }) {
  const issue = await openIssue(character, id);
  Windows.update(player, { reading: issue.id });
  return { issue };
}

async function preview({ player, character }) {
  Team.demandEditor(character);
  const issue = await Views.preview();
  Windows.update(player, { reading: null });
  return { issue };
}

function layDown({ player }) {
  Windows.update(player, { reading: null });
  return {};
}

const ACTIONS = {
  turn,
  choose,
  search,
  read,
  preview,
  layDown,
  report: Reports.add,
  keepArticle: Reports.dismiss,
  create: Writing.create,
  submit: Writing.submit,
  withdraw: Writing.withdraw,
  discard: Writing.discard,
  correct: Desk.correct,
  accept: Desk.accept,
  sendBack: Desk.sendBack,
  place: Desk.place,
  unplace: Desk.unplace,
  move: Desk.move,
  publish: Press.publish,
  retractArticle: Press.retractArticle,
  retractIssue: Press.retractIssue,
  appoint: Team.appoint,
  hire: Team.hire,
  deputise: Team.deputise,
  dismiss: Team.dismiss,
  createStand: Stands.create,
  removeStand: Stands.remove,
};

async function run(who, order) {
  if (!Object.hasOwn(ACTIONS, order.action)) return null;
  const { id, text = "", issue = null } = await ACTIONS[order.action](who, order);
  if (id !== undefined) Windows.update(who.player, { id });
  return { text, issue };
}

module.exports = { run, openIssue };
