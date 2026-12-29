// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const Db = Core.service("db");

const TENANT = "tenant";
const KEY = "key";

const tenancies = new Map();

function readRow(row, keys) {
  return {
    id: Number(row.id),
    lodgingId: Number(row.lodging_id),
    title: String(row.lodging_title),
    characterId: Number(row.character_id),
    rent: Number(row.rent),
    weeks: Number(row.weeks),
    paidUntil: Number(row.paid_until),
    arrearsSince: row.arrears_since === null ? null : Number(row.arrears_since),
    isLeaving: Number(row.is_leaving) === 1,
    keys,
  };
}

async function load() {
  const rows = await Db.query("SELECT id, lodging_id, lodging_title, character_id, rent, weeks, paid_until, arrears_since, is_leaving FROM rw_housing_tenancy WHERE ended_at IS NULL");
  const keyRows = await Db.query("SELECT tenancy_id, character_id, can_chest FROM rw_housing_key ORDER BY given_at, character_id");
  for (const row of rows) {
    const keys = keyRows
      .filter((key) => Number(key.tenancy_id) === Number(row.id))
      .map((key) => ({ characterId: Number(key.character_id), canChest: Number(key.can_chest) === 1 }));
    put(readRow(row, keys));
  }
}

function put(tenancy) {
  tenancies.set(tenancy.lodgingId, tenancy);
  return tenancy;
}

function of(lodgingId) {
  return tenancies.get(lodgingId) ?? null;
}

function all() {
  return [...tenancies.values()];
}

function current({ id, lodgingId }) {
  const tenancy = of(lodgingId);
  return tenancy?.id === id ? tenancy : null;
}

function change(tenancy, patch) {
  const latest = current(tenancy);
  return latest ? put({ ...latest, ...patch }) : null;
}

function drop(tenancy) {
  if (current(tenancy)) tenancies.delete(tenancy.lodgingId);
}

function keyOf(tenancy, characterId) {
  return tenancy.keys.find((key) => key.characterId === characterId) ?? null;
}

function access(characterId, lodgingId) {
  const tenancy = of(lodgingId);
  if (!tenancy) return null;
  if (tenancy.characterId === characterId) return TENANT;
  return keyOf(tenancy, characterId) ? KEY : null;
}

function mayUseChest(characterId, tenancy) {
  return tenancy.characterId === characterId || keyOf(tenancy, characterId)?.canChest === true;
}

function withAccess(characterId) {
  return all().filter(({ lodgingId }) => access(characterId, lodgingId));
}

function rentedBy(characterId) {
  return all().filter((tenancy) => tenancy.characterId === characterId);
}

module.exports = { TENANT, load, put, of, all, current, change, drop, keyOf, access, mayUseChest, withAccess, rentedBy };
