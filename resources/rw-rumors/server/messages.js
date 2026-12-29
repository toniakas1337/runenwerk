// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { inform } = require("./base.js");
const People = require("./people.js");

const Characters = Core.service("characters");
const Db = Core.service("db");

async function tell(account, text, kind) {
  const player = People.byAccount(account);
  if (player && Characters.active(player)) {
    inform(player, text, kind);
    return;
  }
  await Db.query("INSERT INTO rw_rumors_message (account_id, text, kind, made_at) VALUES (?, ?, ?, ?)", [account, text, kind, Date.now()]);
}

async function deliver(player, account) {
  const waiting = await Db.query("SELECT id, text, kind FROM rw_rumors_message WHERE account_id = ? ORDER BY id", [account]);
  for (const { id, text, kind } of waiting) {
    const { affectedRows } = await Db.query("DELETE FROM rw_rumors_message WHERE id = ?", [id]);
    if (affectedRows) inform(player, String(text), String(kind));
  }
}

module.exports = { tell, deliver };
