// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { office, permissions, DAY_MS } = require("./config.js");
const { Locale, report, refuse, inform, tell } = require("./base.js");
const Articles = require("./articles.js");
const Log = require("./log.js");
const Words = require("./words.js");

const Characters = Core.service("characters");
const Db = Core.service("db");
const Permissions = Core.service("permissions", ["can"]);

const NAME_MAX = 80;
const RANKS = ["chief", "deputy", "editor"];

let members = new Map();

async function load() {
  const rows = await Db.query("SELECT character_id, role, since_at, seen_at FROM rw_paper_member ORDER BY since_at");
  members = new Map(rows.map((row) => [Number(row.character_id), { id: Number(row.character_id), role: row.role, since: Number(row.since_at), seenAt: Number(row.seen_at) }]));
}

function all() {
  return [...members.values()].sort((a, b) => RANKS.indexOf(a.role) - RANKS.indexOf(b.role) || a.since - b.since);
}

function roleOf(characterId) {
  return members.get(characterId)?.role ?? "";
}

function chief() {
  return all().find(({ role }) => role === "chief") ?? null;
}

function absentMs() {
  const current = chief();
  if (!current || Characters.playerOf(current.id)) return 0;
  return Date.now() - current.seenAt;
}

function isStandingIn(characterId) {
  return roleOf(characterId) === "deputy" && chief() !== null && absentMs() >= office.deputyAfterDays * DAY_MS;
}

function canPublish(characterId) {
  return roleOf(characterId) === "chief" || isStandingIn(characterId);
}

async function can(player, what) {
  return Core.has("permissions") && (await Permissions.can(player, permissions[what])) === true;
}

async function rights(player, character) {
  const [canAppoint, canModerate, canStands] = await Promise.all(["chief", "texts", "stands"].map((what) => can(player, what)));
  return {
    role: roleOf(character.id),
    isEditor: members.has(character.id),
    isChief: roleOf(character.id) === "chief",
    canPublish: canPublish(character.id),
    canAppoint,
    canDismissChief: canAppoint || canModerate,
    canModerate,
    canStands,
  };
}

async function demand(player, what) {
  if (!(await can(player, what))) refuse("notAllowed");
}

function demandEditor(character) {
  if (!members.has(character.id)) refuse("office.notEditor");
}

function demandChief(character) {
  if (roleOf(character.id) !== "chief") refuse("office.notChief");
}

async function noteSeen(characterId) {
  const member = members.get(characterId);
  if (!member) return;
  const seenAt = Date.now();
  members.set(characterId, { ...member, seenAt });
  await Db.query("UPDATE rw_paper_member SET seen_at = ? WHERE character_id = ?", [seenAt, characterId]);
}

async function findByName(value) {
  const name = Words.line(value, NAME_MAX);
  if (!name) refuse("office.noName");
  const found = await Characters.byName(name);
  if (!found.length) refuse("office.unknown", { name });
  if (found.length > 1) refuse("office.ambiguous", { name });
  return found[0];
}

async function put(characterId, role) {
  const now = Date.now();
  await Db.query(
    "INSERT INTO rw_paper_member (character_id, role, since_at, seen_at) VALUES (?, ?, ?, ?) ON DUPLICATE KEY UPDATE role = VALUES(role), seen_at = VALUES(seen_at)",
    [characterId, role, now, now],
  );
  await load();
}

async function drop(characterId) {
  await Db.query("DELETE FROM rw_paper_member WHERE character_id = ?", [characterId]);
  await load();
}

async function install(who, person) {
  const previous = chief();
  if (previous?.id === person.id) refuse("office.already", { name: person.name });
  if (previous) await drop(previous.id);
  await put(person.id, "chief");
  await Log.write(who, "appoint-chief", { targetId: person.id });
  if (previous) tell(previous.id, Locale.text("office.toldReplaced"), "warning");
  tell(person.id, Locale.text("office.toldChief"), "success");
  return { text: Locale.text("office.appointed", { name: person.name }) };
}

async function appoint(who, { name }) {
  await demand(who.player, "chief");
  return install(who, await findByName(name));
}

async function appointCharacter(who, characterId) {
  await demand(who.player, "chief");
  const player = Characters.playerOf(characterId) ?? refuse("office.gone");
  return install(who, Characters.active(player) ?? refuse("office.gone"));
}

async function hire(who, { name }) {
  demandChief(who.character);
  const person = await findByName(name);
  if (members.has(person.id)) refuse("office.already", { name: person.name });
  if (all().filter(({ role }) => role !== "chief").length >= office.editorsMax) refuse("office.full", { max: office.editorsMax });
  await put(person.id, "editor");
  await Log.write(who, "hire", { targetId: person.id });
  tell(person.id, Locale.text("office.toldHired"), "success");
  return { text: Locale.text("office.hired", { name: person.name }) };
}

async function deputise(who, { id }) {
  demandChief(who.character);
  const member = members.get(id) ?? refuse("office.gone");
  if (member.role === "chief") refuse("office.gone");
  const isDeputy = member.role === "deputy";
  for (const other of all().filter(({ role }) => role === "deputy")) await put(other.id, "editor");
  if (!isDeputy) await put(id, "deputy");
  await Log.write(who, isDeputy ? "deputy-off" : "deputy-on", { targetId: id });
  if (!isDeputy) tell(id, Locale.text("office.toldDeputy"), "success");
  return { text: Locale.text(isDeputy ? "office.deputyOff" : "office.deputyOn") };
}

async function demandDismissal(who, { role }) {
  if ((await can(who.player, "chief")) || (await can(who.player, "texts"))) return;
  if (role === "chief") refuse("notAllowed");
  demandChief(who.character);
}

async function dismiss(who, { id }) {
  const member = members.get(id) ?? refuse("office.gone");
  const isOwn = id === who.character.id;
  if (!isOwn) await demandDismissal(who, member);
  await drop(id);
  await Log.write(who, isOwn ? "resign" : "dismiss", { targetId: id });
  if (!isOwn) tell(id, Locale.text("office.toldDismissed"), "warning");
  if (member.role === "chief") await tellStaff();
  return { text: Locale.text(isOwn ? "office.resigned" : "office.dismissed") };
}

async function dismissChief(who, characterId) {
  if (roleOf(characterId) !== "chief") refuse("office.gone");
  return dismiss(who, { id: characterId });
}

function tellTeam(text, exceptId) {
  for (const { id } of members.values()) if (id !== exceptId) tell(id, text);
}

async function vacancy() {
  const days = Math.floor(absentMs() / DAY_MS);
  if (chief() && days < office.reportAfterDays) return "";
  const waiting = await Articles.countWaiting();
  if (chief()) return Locale.plural("office.chiefAbsent", days);
  return members.size || waiting ? Locale.text("office.vacant") : "";
}

async function tellStaffMember(player, text) {
  if (text && (await can(player, "chief"))) inform(player, text, "warning");
}

async function tellStaff() {
  const text = await vacancy();
  for (const { player, character } of Characters.sessions()) if (character) await tellStaffMember(player, text).catch(report);
}

module.exports = {
  load, all, chief, absentMs, roleOf, isStandingIn, canPublish, can, rights, demand, demandEditor, noteSeen, appoint, appointCharacter, hire, deputise, dismiss, dismissChief, tellTeam, tellStaffMember, vacancy,
};
