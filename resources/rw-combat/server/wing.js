// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const Db = Core.service("db");
const World = Core.service("world");
const Permissions = Core.service("permissions", ["can"]);
const Config = require("./defaults.js");
const { report, isConnected, say } = require("./util.js");

const { RESOURCE } = Config;
const NAME = "hospital-wing";
const PERMISSION = "world";
const CASTLE_MAP = "overland";

const Locale = Core.locale(RESOURCE);

let spot = null;

async function load() {
  await Db.query(
    `CREATE TABLE IF NOT EXISTS rw_combat_place (
       name VARCHAR(24) NOT NULL PRIMARY KEY,
       area_id VARCHAR(64) NOT NULL,
       x DOUBLE NOT NULL,
       y DOUBLE NOT NULL,
       z DOUBLE NOT NULL,
       yaw DOUBLE NOT NULL DEFAULT 0
     ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
  );
  const [row] = await Db.query("SELECT area_id, x, y, z, yaw FROM rw_combat_place WHERE name = ?", [NAME]);
  spot = row ? { x: Number(row.x), y: Number(row.y), z: Number(row.z), area: String(row.area_id), yaw: Number(row.yaw) } : null;
  return spot;
}

function travel(player, destination) {
  if (player.fastTravel(destination) !== 0) return true;
  console.error(`[${RESOURCE}] The game does not know the destination ${destination}, the character stays where it is`);
  return false;
}

async function send(player) {
  if (!spot) return travel(player, Config.fallback);
  try {
    await World.send(player, { id: NAME, name: Locale.text("wing.title"), place: spot });
    return true;
  } catch (err) {
    report(err);
    return isConnected(player) && travel(player, Config.fallback);
  }
}

function wake(player, health) {
  if (!spot) {
    player.revive?.({ health });
    return Config.fallback;
  }
  player.respawn?.({ position: { x: spot.x, y: spot.y, z: spot.z }, yaw: spot.yaw });
  return "";
}

async function set(player) {
  const here = player.position;
  const location = player.location?.();
  if (!here || !location) return { error: Locale.text("wing.noArea") };
  if (String(location.areaId).toLowerCase() !== CASTLE_MAP) return { error: Locale.text("wing.wrongArea") };
  const fresh = { x: here.x, y: here.y, z: here.z, area: String(location.areaId), yaw: Number(location.yaw) || 0 };
  await Db.query(
    `INSERT INTO rw_combat_place (name, area_id, x, y, z, yaw) VALUES (?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE area_id = VALUES(area_id), x = VALUES(x), y = VALUES(y), z = VALUES(z), yaw = VALUES(yaw)`,
    [NAME, fresh.area, fresh.x, fresh.y, fresh.z, fresh.yaw],
  );
  spot = fresh;
  console.info(`[${RESOURCE}] Hospital wing set by account ${player.accountId} (${Math.round(fresh.x)}, ${Math.round(fresh.y)}, ${Math.round(fresh.z)})`);
  return { text: Locale.text("wing.set") };
}

async function remove(player) {
  if (!spot) return { error: Locale.text("wing.noneSet") };
  await Db.query("DELETE FROM rw_combat_place WHERE name = ?", [NAME]);
  spot = null;
  console.info(`[${RESOURCE}] Hospital wing removed by account ${player.accountId}`);
  return { text: Locale.text("wing.removed", { fallback: Config.fallback }) };
}

function describe(player) {
  if (!spot) return say(player, Locale.text("wing.missing", { fallback: Config.fallback }));
  say(player, Locale.text("wing.shown", { area: spot.area, x: Math.round(spot.x), y: Math.round(spot.y), z: Math.round(spot.z) }));
}

async function mayManage(player) {
  return Core.has("permissions") && (await Permissions.can(player, PERMISSION)) === true;
}

function answer(player, { text, error }) {
  say(player, text ?? error);
}

async function manage(player, words) {
  if (!(await mayManage(player))) return say(player, Locale.text("wing.staffOnly"));
  if (!isConnected(player)) return;
  try {
    if (words[0] === "set") return answer(player, await set(player));
    if (words[0] === "remove") return answer(player, await remove(player));
    if (!words.length || words[0] === "show") return describe(player);
    say(player, Locale.text("wing.usage"));
  } catch (err) {
    report(err);
    say(player, Locale.text("wing.failed"));
  }
}

module.exports = { load, send, wake, manage, mayManage, set, remove, place: () => spot, exists: () => Boolean(spot) };
