// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { FULL } = require("./config.js");
const { report, plays } = require("./base.js");
const { inTurn } = require("./turns.js");
const Kinds = require("./kinds.js");

const Characters = Core.service("characters");
const Db = Core.service("db");

const COLUMNS = "id, character_id, kind, look, name, place, is_out, satiety, price, renamed_at";
const LIST_MAX = 60;
const MATCHES_MAX = 20;

const owned = new Map();
const loaded = new Set();
const unsaved = new Set();

function readRow(row) {
  return {
    id: Number(row.id),
    characterId: Number(row.character_id),
    kind: String(row.kind),
    look: String(row.look),
    name: String(row.name),
    place: Kinds.placeFor(String(row.kind), String(row.place)),
    isOut: Number(row.is_out) === 1,
    satiety: Number(row.satiety),
    price: Number(row.price),
    renamedAt: Number(row.renamed_at),
  };
}

function turnOf(characterId) {
  return `pet:${characterId}`;
}

function of(characterId) {
  return owned.get(characterId) ?? null;
}

function isLoaded(characterId) {
  return loaded.has(characterId);
}

function load(player, characterId) {
  return inTurn(turnOf(characterId), async () => {
    if (loaded.has(characterId)) return of(characterId);
    const [row] = await Db.query(`SELECT ${COLUMNS} FROM rw_pets_animal WHERE character_id = ?`, [characterId]);
    if (!plays(player, characterId)) return null;
    loaded.add(characterId);
    if (row) owned.set(characterId, readRow(row));
    return of(characterId);
  });
}

function write(pet) {
  return Db.query("UPDATE rw_pets_animal SET name = ?, place = ?, is_out = ?, satiety = ?, renamed_at = ? WHERE id = ? AND character_id = ?", [
    pet.name, pet.place, pet.isOut ? 1 : 0, pet.satiety, pet.renamedAt, pet.id, pet.characterId,
  ]);
}

function save(characterId) {
  const pet = of(characterId);
  if (!pet || !unsaved.delete(characterId)) return Promise.resolve();
  return inTurn(turnOf(characterId), () => write(of(characterId) ?? pet)).catch((err) => {
    if (of(characterId)) unsaved.add(characterId);
    throw err;
  });
}

function change(characterId, patch) {
  const pet = of(characterId);
  if (!pet) return null;
  const next = { ...pet, ...patch };
  owned.set(characterId, next);
  unsaved.add(characterId);
  return next;
}

async function unload(characterId) {
  const saving = save(characterId);
  owned.delete(characterId);
  loaded.delete(characterId);
  await saving;
}

async function saveAll() {
  for (const characterId of [...unsaved]) await save(characterId).catch(report);
}

async function adopt(characterId, { kind, look, name, price }) {
  const place = Kinds.get(kind).places[0];
  const result = await Db.query(
    "INSERT INTO rw_pets_animal (character_id, kind, look, name, place, is_out, satiety, price, renamed_at, acquired_at) VALUES (?, ?, ?, ?, ?, 1, ?, ?, 0, ?)",
    [characterId, kind, look, name, place, FULL, price, Date.now()],
  );
  const pet = { id: Number(result.insertId), characterId, kind, look, name, place, isOut: true, satiety: FULL, price, renamedAt: 0 };
  if (loaded.has(characterId)) owned.set(characterId, pet);
  return pet;
}

async function release(pet) {
  const { affectedRows } = await Db.query("DELETE FROM rw_pets_animal WHERE id = ? AND character_id = ?", [pet.id, pet.characterId]);
  if (!affectedRows) return false;
  owned.delete(pet.characterId);
  unsaved.delete(pet.characterId);
  return true;
}

async function pass(pet, characterId) {
  await save(pet.characterId);
  const { affectedRows } = await Db.query("UPDATE rw_pets_animal SET character_id = ? WHERE id = ? AND character_id = ?", [characterId, pet.id, pet.characterId]);
  if (!affectedRows) return null;
  const next = { ...(of(pet.characterId) ?? pet), characterId };
  owned.delete(pet.characterId);
  unsaved.delete(pet.characterId);
  if (loaded.has(characterId)) owned.set(characterId, next);
  return next;
}

async function find(id) {
  const [row] = await Db.query(`SELECT ${COLUMNS} FROM rw_pets_animal WHERE id = ?`, [id]);
  return row ? readRow(row) : null;
}

function rename(pet, name, renamedAt) {
  return inTurn(turnOf(pet.characterId), async () => {
    await Db.query("UPDATE rw_pets_animal SET name = ?, renamed_at = ? WHERE id = ?", [name, renamedAt, pet.id]);
    const current = [...owned.values()].find(({ id }) => id === pet.id);
    if (current) owned.set(current.characterId, { ...current, name, renamedAt });
    return current?.characterId ?? null;
  });
}

async function list(text) {
  if (!text) return (await Db.query(`SELECT ${COLUMNS} FROM rw_pets_animal ORDER BY id DESC LIMIT ${LIST_MAX}`)).map(readRow);
  const pattern = `%${text.replace(/[\\%_]/g, "\\$&")}%`;
  const owners = (await Characters.byName(text)).map(({ id }) => id).slice(0, MATCHES_MAX);
  const marks = owners.length ? ` OR character_id IN (${owners.map(() => "?").join(", ")})` : "";
  const rows = await Db.query(`SELECT ${COLUMNS} FROM rw_pets_animal WHERE name LIKE ?${marks} ORDER BY id DESC LIMIT ${LIST_MAX}`, [pattern, ...owners]);
  return rows.map(readRow);
}

module.exports = { of, isLoaded, all: () => [...owned.values()], load, unload, change, save, saveAll, adopt, release, pass, find, rename, list };
