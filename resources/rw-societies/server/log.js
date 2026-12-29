// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { RESOURCE, keepDays } = require("./config.js");
const { DAY_MS, report } = require("./base.js");

const Db = Core.service("db");

function write({ societyId, kind, actorId = null, targetId = null, isStaff = false, detail = "" }) {
  return Db.query("INSERT INTO rw_societies_log (society_id, kind, actor_id, target_id, is_staff, detail, noted_at) VALUES (?, ?, ?, ?, ?, ?, ?)", [
    societyId,
    kind,
    actorId,
    targetId,
    isStaff ? 1 : 0,
    detail,
    Date.now(),
  ]);
}

function add(entry) {
  if (entry.isStaff) console.info(`[${RESOURCE}] Staff character ${entry.actorId}: ${entry.kind}, society ${entry.societyId}${entry.detail ? `, ${entry.detail}` : ""}`);
  return write(entry).catch(report);
}

function list(societyId) {
  return Db.query("SELECT kind, actor_id, target_id, is_staff, detail, noted_at FROM rw_societies_log WHERE society_id = ? ORDER BY id DESC LIMIT 40", [societyId]);
}

function sweep() {
  return Db.query("DELETE FROM rw_societies_log WHERE noted_at < ?", [Date.now() - keepDays * DAY_MS]);
}

module.exports = { add, list, sweep };
