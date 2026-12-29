// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { announce, notices, rewards, week: turn } = require("./config.js");
const { Locale, run, inform, chatAll } = require("./base.js");
const Members = require("./members.js");
const Tasks = require("./tasks.js");

const Characters = Core.service("characters");

function houseName(house) {
  return Locale.text(`page.houses.${house}`);
}

function joinHouses(rows) {
  return new Intl.ListFormat(Locale.code, { type: "conjunction" }).format(rows.map(({ house }) => houseName(house)));
}

function dayName(at) {
  return new Intl.DateTimeFormat(Locale.code, { timeZone: turn.timeZone, weekday: "long" }).format(at);
}

function present() {
  return Characters.sessions().filter(({ character }) => character);
}

function counted(characterId, week, { house, done, goal }, share) {
  if (!notices) return;
  const isWeekFull = share.total >= week.task.perWeek;
  const isDayFull = share.today >= week.task.perDay;
  const key = isWeekFull ? "counted.weekFull" : isDayFull ? "counted.dayFull" : "counted.more";
  inform(Characters.playerOf(characterId), Locale.text(key, { title: Tasks.titleOf(week.task), house: houseName(house), done, goal }), "success");
}

async function tellHouse(house, text) {
  for (const { player, character } of present()) {
    if ((await Members.read(character.id))?.house === house) inform(player, text, "success");
  }
}

function reached(week, house) {
  const values = { house: houseName(house), title: Tasks.titleOf(week.task), day: dayName(week.endsAt) };
  const text = rewards.goal ? Locale.plural("reached", rewards.goal, values) : Locale.text("reachedPlain", values);
  run(() => tellHouse(house, text));
}

function closed(week, results) {
  if (!announce) return;
  const title = Tasks.titleOf(week.task);
  const done = results.filter((row) => row.done >= row.goal);
  const best = results.filter(({ isBest }) => isBest);
  chatAll(done.length ? Locale.text("closed.reached", { title, houses: joinHouses(done) }) : Locale.text("closed.none", { title }));
  if (best.length) chatAll(Locale.text("closed.best", { houses: joinHouses(best) }));
}

function resultText(week, { house, goal, done, isBest, points }) {
  const values = { title: Tasks.titleOf(week.task), house: houseName(house), done, goal };
  if (points === 0) return Locale.text(done >= goal ? "result.reachedPlain" : "result.missed", values);
  if (done < goal) return Locale.plural("result.onlyBest", points, values);
  return Locale.plural(isBest ? "result.best" : "result.reached", points, values);
}

async function tell(player, characterId, { week, last }) {
  const member = await Members.read(characterId);
  if (!week || !member?.house || !(await Members.markTold(characterId, week.id))) return;
  const own = last && last.id > member.toldWeek ? last.houses.find(({ house }) => house === member.house) : null;
  if (own) inform(player, resultText(last, own), own.points > 0 ? "success" : undefined);
  inform(player, Locale.text("task", { title: Tasks.titleOf(week.task), text: Tasks.textOf(week.task) }));
}

async function tellAll(news) {
  for (const { player, character } of present()) await tell(player, character.id, news);
}

module.exports = { counted, reached, closed, tell, tellAll };
