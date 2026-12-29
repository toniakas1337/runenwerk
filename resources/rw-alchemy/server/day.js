// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const Db = Core.service("db");

const COLUMNS = ["gathered", "sold"];

function check(column) {
  if (!COLUMNS.includes(column)) throw new Error(`Unknown counter ${column}`);
}

async function read(characterId) {
  const [row] = await Db.query("SELECT gathered, sold FROM rw_alchemy_day WHERE character_id = ? AND day = CURDATE()", [characterId]);
  return { gathered: Number(row?.gathered ?? 0), sold: Number(row?.sold ?? 0) };
}

async function open(characterId) {
  await Db.query("INSERT IGNORE INTO rw_alchemy_day (character_id, day) VALUES (?, CURDATE())", [characterId]);
}

async function reserve(characterId, column, amount, limit) {
  check(column);
  await open(characterId);
  const result = await Db.query(
    `UPDATE rw_alchemy_day SET ${column} = ${column} + ? WHERE character_id = ? AND day = CURDATE() AND ${column} + ? <= ?`,
    [amount, characterId, amount, limit],
  );
  return result.affectedRows === 1;
}

async function add(characterId, column, amount) {
  check(column);
  await open(characterId);
  await Db.query(`UPDATE rw_alchemy_day SET ${column} = ${column} + ? WHERE character_id = ? AND day = CURDATE()`, [amount, characterId]);
}

async function release(characterId, column, amount) {
  check(column);
  await Db.query(
    `UPDATE rw_alchemy_day SET ${column} = ${column} - ? WHERE character_id = ? AND day = CURDATE() AND ${column} >= ?`,
    [amount, characterId, amount],
  );
}

async function cleanUp() {
  await Db.query("DELETE FROM rw_alchemy_day WHERE day < CURDATE() - INTERVAL 30 DAY");
}

module.exports = { read, reserve, add, release, cleanUp };
