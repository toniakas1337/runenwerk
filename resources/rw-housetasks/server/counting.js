// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const { DEEDS, read } = require("./deeds.js");
const { dayOf } = require("./time.js");
const { inLine } = require("./queue.js");
const Heard = require("./heard.js");
const Herald = require("./herald.js");
const Members = require("./members.js");
const Store = require("./store.js");
const Tasks = require("./tasks.js");
const Weeks = require("./weeks.js");

async function add(week, { characterId, amount, mark }, isDaily, at) {
  const { house, isExempt } = await Members.refresh(characterId);
  if (!house || isExempt || !week.houses.some((row) => row.house === house)) return;
  const day = dayOf(at);
  const share = await Store.shareOf(week.id, characterId, day);
  const counted = Math.min(amount, week.task.perDay - share.today, week.task.perWeek - share.total);
  if (counted <= 0) return;
  const fullMark = isDaily && mark !== null ? `${mark}:${day}` : mark;
  if (!(await Store.addDeed({ weekId: week.id, characterId, house, day, amount: counted, mark: fullMark, at }))) return;
  const row = Weeks.raise(house, counted);
  Herald.counted(characterId, week, row, { today: share.today + counted, total: share.total + counted });
  await Weeks.noteReached(row, at);
}

async function take(id, data, entries, at) {
  await Heard.note(id, at);
  await Weeks.turn(at);
  const week = Weeks.running();
  if (!week || week.task.counts !== id || !Tasks.fits(week.task, data)) return;
  for (const entry of entries) await add(week, entry, DEEDS[id].isDaily === true, at);
}

function listen(guard) {
  for (const [id, { event }] of Object.entries(DEEDS)) {
    Events.on(
      event,
      guard((data) => {
        const at = Date.now();
        const entries = read(id, data);
        return entries.length ? inLine(() => take(id, data, entries, at)) : null;
      }),
    );
  }
}

module.exports = { listen };
