// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { DAY_MS } = require("./config.js");

const Db = Core.service("db");

const minds = new Map();

async function load(characterId) {
  const rows = await Db.query(
    `SELECT h.text_id, h.loss, h.heard_at, h.is_forgotten FROM rw_rumors_heard h JOIN rw_rumors_text t ON t.id = h.text_id
     WHERE h.character_id = ? AND (t.ends_at > ? OR h.heard_at > ?)`,
    [characterId, Date.now(), Date.now() - DAY_MS],
  );
  const known = minds.get(characterId) ?? new Map();
  for (const row of rows) {
    known.set(Number(row.text_id), { loss: Number(row.loss), heardAt: Number(row.heard_at), isForgotten: Number(row.is_forgotten) === 1 });
  }
  minds.set(characterId, known);
}

function of(characterId) {
  return minds.get(characterId) ?? null;
}

async function add(characterId, textId, loss) {
  const heardAt = Date.now();
  minds.get(characterId)?.set(textId, { loss, heardAt, isForgotten: false });
  await Db.query("INSERT IGNORE INTO rw_rumors_heard (text_id, character_id, loss, heard_at) VALUES (?, ?, ?, ?)", [textId, characterId, loss, heardAt]);
}

async function forget(characterId, textId) {
  const entry = minds.get(characterId)?.get(textId);
  if (!entry) return;
  minds.get(characterId).set(textId, { ...entry, isForgotten: true });
  await Db.query("UPDATE rw_rumors_heard SET is_forgotten = 1 WHERE character_id = ? AND text_id = ?", [characterId, textId]);
}

async function listeners(textId) {
  const [row] = await Db.query("SELECT COUNT(*) AS total FROM rw_rumors_heard WHERE text_id = ?", [textId]);
  return Math.max(0, Number(row.total) - 1);
}

module.exports = { load, of, add, forget, listeners, unload: (characterId) => minds.delete(characterId) };
