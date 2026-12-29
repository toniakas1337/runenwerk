// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { DAY_MS, logDays } = require("./config.js");
const { report } = require("./base.js");

const Db = Core.service("db");

const DETAIL_MAX = 191;

async function write(lodgingId, characterId, what, detail = "") {
  try {
    await Db.query("INSERT INTO rw_housing_log (lodging_id, character_id, what, detail, created_at) VALUES (?, ?, ?, ?, ?)", [
      lodgingId, characterId, what, detail.slice(0, DETAIL_MAX), Date.now(),
    ]);
  } catch (err) {
    report(err);
  }
}

async function list(lodgingId) {
  const rows = await Db.query("SELECT character_id, what, detail, created_at FROM rw_housing_log WHERE lodging_id = ? ORDER BY id DESC LIMIT 60", [lodgingId]);
  return rows.map((row) => ({ characterId: Number(row.character_id), what: String(row.what), detail: String(row.detail), at: Number(row.created_at) }));
}

function sweep() {
  return Db.query("DELETE FROM rw_housing_log WHERE created_at < ?", [Date.now() - logDays * DAY_MS]);
}

module.exports = { write, list, sweep };
