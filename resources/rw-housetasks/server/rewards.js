// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { RESOURCE } = require("./config.js");
const { Locale, logError, run } = require("./base.js");
const Store = require("./store.js");
const Tasks = require("./tasks.js");

const House = Core.service("house");
const Chronicle = Core.service("chronicle", ["add"]);

const KIND = "house";
const REASON_MAX = 180;

async function payOne({ weekId, house, points, task }) {
  await House.award(house, points, {
    module: RESOURCE,
    reason: Locale.text("rewards.reason", { title: Tasks.titleOf(task) }).slice(0, REASON_MAX),
    reference: `${RESOURCE}:${weekId}:${house}`,
  });
  await Store.markPaid(weekId, house, Date.now());
  console.info(`[${RESOURCE}] Week ${weekId}: ${points} points for ${house}`);
}

async function payOpen() {
  for (const row of await Store.unpaid()) {
    try {
      await payOne(row);
    } catch (err) {
      console.error(`[${RESOURCE}] Week ${row.weekId}: the ${row.points} points for ${row.house} are not booked yet, the next try follows within the hour.`);
      logError(err);
    }
  }
}

async function writeOne(week, row, { id, amount }) {
  const title = Tasks.titleOf(week.task);
  await Chronicle.add(id, { module: RESOURCE, kind: KIND, key: "chronicle.first", values: { house: row.house, title }, mark: "first" });
  if (row.done < row.goal) return;
  const key = row.isBest ? "chronicle.best" : "chronicle.reached";
  await Chronicle.add(id, { module: RESOURCE, kind: KIND, key, values: { house: row.house, title, count: amount }, mark: `week:${week.id}`, routine: true });
}

async function writeAll(week, results) {
  for (const row of results) {
    for (const helper of await Store.helpers(week.id, row.house)) await writeOne(week, row, helper).catch(logError);
  }
}

function remember(week, results) {
  if (Core.has("chronicle")) run(() => writeAll(week, results));
}

module.exports = { payOpen, remember };
