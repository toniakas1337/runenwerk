// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const crypto = require("node:crypto");
const Core = Imports.get("rw-core").core;
const { keepDays } = require("./config.js");
const { Locale, DAY_MS, refuse } = require("./base.js");

const Characters = Core.service("characters");
const Db = Core.service("db");

const ACTIVE = "active";
const GONE = "gone";
const ROOM_KEY_BYTES = 12;
const COLUMNS = { name: "name", lighting: "lighting", password: "password", hint: "hint" };

const societies = new Map();
const names = new Map();

function newRoomKey() {
  return crypto.randomBytes(ROOM_KEY_BYTES).toString("hex");
}

function readEntrance(row) {
  if (row.area_id === null) return null;
  return { x: Number(row.x), y: Number(row.y), z: Number(row.z), yaw: Number(row.yaw), area: String(row.area_id), region: "", world: 0 };
}

function readRow(row) {
  return {
    id: Number(row.id),
    name: String(row.name),
    sign: String(row.sign),
    roomKey: String(row.room_key),
    lighting: String(row.lighting),
    password: row.password ?? "",
    hint: row.hint ?? "",
    entrance: readEntrance(row),
    movedAt: Number(row.moved_at),
    foundedAt: Number(row.founded_at),
    members: new Map(),
  };
}

function readMember(row) {
  return { characterId: Number(row.character_id), rank: Number(row.member_rank), joinedAt: Number(row.joined_at), seenAt: Number(row.seen_at) };
}

async function learnNames(ids) {
  const unknown = [...new Set(ids)].filter((id) => !names.has(id));
  if (unknown.length) for (const { id, name } of await Characters.names(unknown)) names.set(Number(id), name);
}

function nameOf(characterId) {
  return names.get(characterId) ?? Locale.text("unknownName");
}

function get(id) {
  return societies.get(id) ?? null;
}

function all() {
  return [...societies.values()];
}

function of(characterId) {
  return all().filter(({ members }) => members.has(characterId));
}

function memberships(characterId) {
  return of(characterId).length;
}

function demand(societyId, characterId) {
  const society = get(societyId);
  const member = society?.members.get(characterId);
  if (!member) refuse("society.gone");
  return { society, member };
}

function byRoom(roomKey) {
  return all().find((society) => society.roomKey === roomKey) ?? null;
}

async function put(row, members) {
  const society = readRow(row);
  await learnNames(members.map(({ characterId }) => characterId));
  for (const member of members) society.members.set(member.characterId, member);
  societies.set(society.id, society);
  return society;
}

async function load() {
  const rows = await Db.query("SELECT * FROM rw_societies_society WHERE status = ?", [ACTIVE]);
  const members = await Db.query("SELECT m.* FROM rw_societies_member m JOIN rw_societies_society s ON s.id = m.society_id WHERE s.status = ?", [ACTIVE]);
  for (const row of rows) await put(row, members.filter((entry) => Number(entry.society_id) === Number(row.id)).map(readMember));
}

async function open(id) {
  await Db.query("UPDATE rw_societies_society SET status = ? WHERE id = ?", [ACTIVE, id]);
  const [row] = await Db.query("SELECT * FROM rw_societies_society WHERE id = ?", [id]);
  const members = await Db.query("SELECT * FROM rw_societies_member WHERE society_id = ?", [id]);
  return put(row, members.map(readMember));
}

async function set(society, what, value) {
  await Db.query(`UPDATE rw_societies_society SET ${COLUMNS[what]} = ? WHERE id = ?`, [value || null, society.id]);
  society[what] = value;
}

async function moveEntrance(society, { x, y, z, yaw, area }, hint) {
  const now = Date.now();
  await Db.query("UPDATE rw_societies_society SET area_id = ?, x = ?, y = ?, z = ?, yaw = ?, hint = ?, moved_at = ? WHERE id = ?", [area, x, y, z, yaw, hint || null, now, society.id]);
  Object.assign(society, { entrance: { x, y, z, yaw, area, region: "", world: 0 }, hint, movedAt: now });
}

async function addMember(societyId, characterId, rank) {
  const now = Date.now();
  await Db.query("INSERT INTO rw_societies_member (society_id, character_id, member_rank, joined_at, seen_at) VALUES (?, ?, ?, ?, ?)", [societyId, characterId, rank, now, now]);
  await learnNames([characterId]);
  get(societyId)?.members.set(characterId, { characterId, rank, joinedAt: now, seenAt: now });
}

async function dropMember(society, characterId) {
  await Db.query("DELETE FROM rw_societies_member WHERE society_id = ? AND character_id = ?", [society.id, characterId]);
  society.members.delete(characterId);
}

async function setRank(society, characterId, rank) {
  await Db.query("UPDATE rw_societies_member SET member_rank = ? WHERE society_id = ? AND character_id = ?", [rank, society.id, characterId]);
  society.members.get(characterId).rank = rank;
}

async function swapLeader(society, fromId, toId, leaderRank, formerRank) {
  await Db.query("UPDATE rw_societies_member SET member_rank = IF(character_id = ?, ?, ?) WHERE society_id = ? AND character_id IN (?, ?)", [toId, leaderRank, formerRank, society.id, toId, fromId]);
  society.members.get(toId).rank = leaderRank;
  society.members.get(fromId).rank = formerRank;
}

async function seen({ id, name }) {
  names.set(id, name);
  const mine = of(id);
  if (!mine.length) return;
  const now = Date.now();
  await Db.query("UPDATE rw_societies_member SET seen_at = ? WHERE character_id = ?", [now, id]);
  for (const { members } of mine) if (members.has(id)) members.get(id).seenAt = now;
}

async function close(society) {
  await Db.query("UPDATE rw_societies_society SET status = ?, ended_at = ?, password = NULL WHERE id = ?", [GONE, Date.now(), society.id]);
  societies.delete(society.id);
}

function closed() {
  return Db.query("SELECT id, name, sign, founded_at, ended_at FROM rw_societies_society WHERE status = ? ORDER BY ended_at DESC LIMIT 60", [GONE]);
}

async function sweep() {
  const before = Date.now() - keepDays * DAY_MS;
  const old = await Db.query("SELECT id FROM rw_societies_society WHERE status <> ? AND status <> 'paid' AND GREATEST(ended_at, founded_at) < ?", [ACTIVE, before]);
  for (const { id } of old) {
    await Db.query("DELETE FROM rw_societies_member WHERE society_id = ?", [id]);
    await Db.query("DELETE FROM rw_societies_notice WHERE society_id = ?", [id]);
    await Db.query("DELETE FROM rw_societies_society WHERE id = ?", [id]);
  }
}

module.exports = { newRoomKey, learnNames, nameOf, get, all, of, memberships, demand, byRoom, load, open, set, moveEntrance, addMember, dropMember, setRank, swapLeader, seen, close, closed, sweep };
