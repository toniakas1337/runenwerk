// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const { Locale, refuse, clean } = require("./base.js");
const { inLine } = require("./queue.js");
const View = require("./view.js");
const Weeks = require("./weeks.js");

const REASON_MIN = 5;
const REASON_MAX = 200;

async function redraw({ player, character }, data) {
  if (!(await View.canLead(player))) refuse("staff.forbidden");
  const reason = clean(data.reason);
  if (reason.length < REASON_MIN || reason.length > REASON_MAX) refuse("staff.reason", { min: REASON_MIN, max: REASON_MAX });
  const order = { reason, weekId: Number.isInteger(data.weekId) ? data.weekId : null, taskId: typeof data.taskId === "string" ? data.taskId : "" };
  await inLine(() => Weeks.redraw(character, order));
  return Locale.text("staff.redrawn");
}

module.exports = { ACTIONS: new Map(Object.entries({ redraw })) };
