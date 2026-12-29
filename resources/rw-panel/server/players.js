// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { jobsFrom } = require("./config.js");
const { Permissions } = require("./permissions.js");
const Log = require("./log.js");

const Characters = Core.service("characters");
const Downed = Core.service("downed", ["is"]);
const Groups = Core.service("groups");
const House = Core.service("house");
const Jobs = Core.service("jobs");
const Money = Core.service("money");
const Admin = Core.service("admin");

const PREFECT = "prefect";
const CACHE_MS = 20000;
const ACCOUNT_SHORT = 8;
const WARNINGS = 10;
const EMPTY = { house: "", positions: [] };

const cache = new Map();

function readJobs() {
  if (!Core.has("jobs")) return [];
  return Jobs.list(jobsFrom).map((job) => ({
    id: job.id,
    name: job.name,
    grades: job.grades.map(({ grade, name }) => ({ grade, name })),
  }));
}

async function readState(characterId) {
  const cached = cache.get(characterId);
  if (cached && cached.until > Date.now()) return cached;
  const [house, positions] = await Promise.all([
    Core.has("house") ? House.of(characterId) : null,
    Core.has("jobs") ? Jobs.positions(characterId) : [],
  ]);
  const fresh = {
    until: Date.now() + CACHE_MS,
    house: house ?? "",
    positions: positions.map((position) => ({ id: position.job, grade: position.grade })),
  };
  cache.set(characterId, fresh);
  return fresh;
}

function forget(characterId) {
  cache.delete(characterId);
}

function tidy(entries) {
  const present = new Set(entries.map((entry) => entry.character?.id));
  for (const characterId of cache.keys()) {
    if (!present.has(characterId)) cache.delete(characterId);
  }
}

function isOnDuty(player, jobId) {
  return Core.has("jobs") && Jobs.onDuty(player, jobId);
}

function isDowned(character) {
  return Boolean(character) && Core.has("downed") && Downed.is(character.id);
}

function readPlace(entry) {
  return (entry.region || entry.area).replace(/_/g, " ").trim();
}

async function buildRow(entry, names) {
  const player = Characters.byNumber(entry.number);
  const state = entry.character ? await readState(entry.character.id) : EMPTY;
  const onDuty = player ? state.positions.find((position) => isOnDuty(player, position.id)) : null;
  const position = onDuty ?? state.positions[0];
  const roles = player ? await Permissions.roles(player) : [];
  return {
    number: entry.number,
    character: entry.character?.name ?? "",
    player: entry.nickname,
    house: state.house,
    job: position ? (names.get(position.id) ?? position.id) : "",
    onDuty: Boolean(onDuty),
    account: entry.account.launcherId.slice(0, ACCOUNT_SHORT),
    place: readPlace(entry),
    frozen: entry.frozen,
    dead: entry.dead || isDowned(entry.character),
    roles: roles.map((role) => role.name).join(", "),
  };
}

function readJobNames() {
  return new Map(readJobs().map((job) => [job.id, job.name]));
}

async function readList(player) {
  const entries = await Admin.list(player);
  const names = readJobNames();
  tidy(entries);
  const players = await Promise.all(entries.map((entry) => buildRow(entry, names)));
  return { what: "players", players: players.sort((a, b) => a.number - b.number) };
}

async function readMoney(target) {
  const [cash, account] = await Promise.all([Money.cash(target), Money.account(target)]);
  return { cash, balance: account.balance };
}

async function readWarnings(player, target) {
  return (await Admin.warnings(player, target)).slice(0, WARNINGS);
}

async function readCharacter(player, target, permissions) {
  const entry = await Admin.entry(player, target.id);
  const character = entry.character;
  const state = character ? await readState(character.id) : EMPTY;
  const [row, warnings, money, log, isPrefect] = await Promise.all([
    buildRow(entry, readJobNames()),
    readWarnings(player, target),
    character && permissions.includes("money") && Core.has("money") ? readMoney(target) : null,
    permissions.includes("audit") ? Log.read(player, entry.account.id) : null,
    character && Core.has("groups") ? Groups.has(target, PREFECT) : false,
  ]);
  return {
    ...row,
    ...money,
    account: entry.account.launcherId,
    positions: state.positions.map((position) => ({ ...position, onDuty: isOnDuty(target, position.id) })),
    prefect: isPrefect,
    warnings,
    log,
  };
}

module.exports = { readJobs, readList, readCharacter, forget };
