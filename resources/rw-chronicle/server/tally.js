// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const Db = Core.service("db");

async function read(characterId) {
  const rows = await Db.query("SELECT name, amount FROM rw_chronicle_tally WHERE character_id = ?", [characterId]);
  return Object.fromEntries(rows.map((row) => [String(row.name), Number(row.amount)]));
}

async function raise(characterId, name) {
  await Db.query(
    "INSERT INTO rw_chronicle_tally (character_id, name, amount) VALUES (?, ?, 1) ON DUPLICATE KEY UPDATE amount = amount + 1",
    [characterId, name],
  );
  return (await read(characterId))[name] ?? 1;
}

module.exports = { read, raise };
