// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;

const Db = Core.service("db");
const Characters = Core.service("characters");
const Admin = Core.service("admin");

const RESOURCE = "rw-panel";
const LINES = 80;
const TEXT_MAX = 500;
const NAME_MAX = 80;
const LABELLED = new Set([
  "heal",
  "revive",
  "house",
  "job",
  "prefect",
  "money",
  "travel",
  "points",
  "announce",
  "restart",
  "restart-cancel",
  "go-to",
  "bring",
  "freeze",
  "unfreeze",
  "kick",
  "noclip-on",
  "noclip-off",
  "warn",
  "ban",
  "unban",
  "set-time",
  "set-weather",
  "reset-environment",
  "place-set",
  "place-remove",
  "place-travel",
  "needs",
  "knock-out",
  "item",
  "chief",
  "year",
  "topic",
  "teaching",
  "setting-set",
  "setting-reset",
]);

const Locale = Core.locale(RESOURCE);

function nameOf(player) {
  return String(Characters.active(player)?.name ?? player.nickname ?? Locale.text("names.player", { number: player.id })).slice(0, NAME_MAX);
}

function labelOf(action) {
  return LABELLED.has(action) ? Locale.text(`log.actions.${action}`) : String(action);
}

async function setUp() {
  await Db.query(
    `CREATE TABLE IF NOT EXISTS rw_panel_log (
       id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
       created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
       account_id BIGINT UNSIGNED NULL,
       actor VARCHAR(80) NOT NULL,
       action VARCHAR(32) NOT NULL,
       target_account_id BIGINT UNSIGNED NULL,
       target VARCHAR(80) NOT NULL DEFAULT '',
       text VARCHAR(500) NOT NULL DEFAULT '',
       KEY idx_rw_panel_log_target (target_account_id, id)
     ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
  );
}

async function write(player, action, target, text) {
  const values = [
    Characters.session(player)?.account.id ?? null,
    nameOf(player),
    action,
    target ? (Characters.session(target)?.account.id ?? null) : null,
    target ? nameOf(target) : "",
    String(text ?? "").slice(0, TEXT_MAX),
  ];
  try {
    await Db.query("INSERT INTO rw_panel_log (account_id, actor, action, target_account_id, target, text) VALUES (?, ?, ?, ?, ?, ?)", values);
  } catch (err) {
    console.error(`[${RESOURCE}] Log entry not written (${action} by account ${player.accountId}): ${err.message ?? err}`);
  }
}

async function readOwn(targetAccount) {
  const rows = targetAccount
    ? await Db.query(`SELECT created_at, actor, action, target, text FROM rw_panel_log WHERE target_account_id = ? ORDER BY id DESC LIMIT ${LINES}`, [targetAccount])
    : await Db.query(`SELECT created_at, actor, action, target, text FROM rw_panel_log ORDER BY id DESC LIMIT ${LINES}`);
  return rows.map((row) => ({
    at: new Date(row.created_at).getTime(),
    actor: String(row.actor),
    action: labelOf(row.action),
    target: String(row.target),
    text: String(row.text),
    ok: true,
  }));
}

async function readNames(lines) {
  const ids = [...new Set(lines.flatMap((line) => [line.actorCharacterId, line.targetCharacterId]).filter(Number.isInteger))];
  const characters = await Characters.names(ids);
  return new Map(characters.map((character) => [character.id, character.name]));
}

function nameAccount(names, characterId, accountId) {
  if (names.has(characterId)) return names.get(characterId);
  return accountId ? Locale.text("names.account", { id: accountId }) : "";
}

async function readAdmin(player, targetAccount) {
  const lines = await Admin.history(player, LINES, targetAccount || undefined);
  const names = await readNames(lines);
  return lines.map((line) => ({
    at: line.at,
    actor: nameAccount(names, line.actorCharacterId, line.actorAccountId),
    action: labelOf(line.action),
    target: nameAccount(names, line.targetCharacterId, line.targetAccountId),
    text: [line.reason, line.error].filter(Boolean).join(" · "),
    ok: !line.hasFailed,
  }));
}

async function read(player, targetAccount) {
  const [own, admin] = await Promise.all([readOwn(targetAccount), readAdmin(player, targetAccount)]);
  return [...own, ...admin].sort((a, b) => b.at - a.at).slice(0, LINES);
}

module.exports = { nameOf, setUp, write, read };
