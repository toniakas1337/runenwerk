// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const HmpAdmin = Imports.get("hmp-admin");
const Shapes = require("./shapes");
const Clock = require("./clock");

const VIEW_AUDIT = "admin.audit";
const ACTIONS = new Map([
  ["player.goto", "go-to"],
  ["player.bring", "bring"],
  ["player.freeze", "freeze"],
  ["player.release", "unfreeze"],
  ["player.revive", "revive"],
  ["player.kick", "kick"],
  ["player.noclip.enable", "noclip-on"],
  ["player.noclip.disable", "noclip-off"],
  ["moderation.warn", "warn"],
  ["moderation.ban", "ban"],
  ["moderation.unban", "unban"],
  ["environment.time", "set-time"],
  ["environment.weather", "set-weather"],
  ["environment.reset", "reset-environment"],
]);

function shapeEntry(row) {
  return {
    number: row.playerId,
    nickname: row.nickname,
    account: Shapes.account(row),
    character: Shapes.character(row.character),
    area: row.location?.areaId ?? "",
    region: row.location?.regionId ?? "",
    frozen: row.frozen,
    dead: row.dead,
  };
}

function shapeLine(row) {
  return {
    at: Shapes.time(row.createdAt),
    action: ACTIONS.get(row.action) ?? row.action,
    actorCharacterId: row.actorCharacterId,
    actorAccountId: row.actorAccountId,
    targetCharacterId: row.targetCharacterId,
    targetAccountId: row.targetAccountId,
    reason: row.reason === row.action ? "" : row.reason,
    error: row.error,
    hasFailed: row.status === "failed",
  };
}

async function list(actor) {
  return (await HmpAdmin.players.list(actor)).map(shapeEntry);
}

async function entry(actor, target) {
  return shapeEntry(await HmpAdmin.players.get(actor, target));
}

function isNoclip(player) {
  return HmpAdmin.noclip.isActive(player);
}

function toggleNoclip(actor, reason) {
  return HmpAdmin.actions.noclip(actor, reason);
}

async function goTo(actor, target, reason) {
  await HmpAdmin.actions.goto(actor, target, reason);
}

async function bring(actor, target, reason) {
  await HmpAdmin.actions.bring(actor, target, reason);
}

function freeze(actor, target, reason) {
  return HmpAdmin.actions.freeze(actor, target, reason);
}

function unfreeze(actor, target, reason) {
  return HmpAdmin.actions.release(actor, target, reason);
}

async function kick(actor, target, reason) {
  await HmpAdmin.actions.kick(actor, target, reason);
}

async function warn(actor, target, reason) {
  await HmpAdmin.moderation.warn(actor, target, reason);
}

async function warnings(actor, target) {
  const all = await HmpAdmin.moderation.warnings(actor, target);
  return all.map((warning) => ({ at: Shapes.time(warning.createdAt), reason: warning.reason }));
}

async function ban(actor, target, reason, hours) {
  await HmpAdmin.moderation.ban(actor, target, reason, hours);
}

async function environment(actor) {
  const state = await HmpAdmin.actions.environment.state(actor);
  return state ? { hour: state.hour, minute: state.minute, weather: state.weather } : null;
}

async function setTime(actor, hour, minute, reason) {
  await HmpAdmin.actions.environment.time(actor, hour, minute, 0, reason);
  Clock.hold();
}

async function setWeather(actor, weather, reason) {
  await HmpAdmin.actions.environment.weather(actor, weather, reason);
}

async function resetEnvironment(actor, reason) {
  await HmpAdmin.actions.environment.reset(actor, reason);
  Clock.release();
}

async function history(actor, limit, accountId) {
  if (!(await HmpAdmin.permissions.has(actor, VIEW_AUDIT))) return [];
  return (await HmpAdmin.audit.history(actor, limit, accountId)).map(shapeLine);
}

module.exports = {
  list,
  entry,
  isNoclip,
  toggleNoclip,
  goTo,
  bring,
  freeze,
  unfreeze,
  kick,
  warn,
  warnings,
  ban,
  environment,
  setTime,
  setWeather,
  resetEnvironment,
  history,
};
