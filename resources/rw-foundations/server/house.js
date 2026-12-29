// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Mysql = Imports.get("hmp-mysql");
const Houses = Imports.get("hmp-houses");

function contextFor({ module, actor, reason, reference }) {
  return { resource: module, actor, reason, reference };
}

async function of(target) {
  return (await Houses.membership.get(target))?.house ?? null;
}

async function set(target, house, context) {
  await Houses.membership.set(target, house, contextFor(context));
}

function clear(target, context) {
  return Houses.membership.clear(target, contextFor(context));
}

async function standings() {
  return (await Houses.points.standings()).map((row) => ({ house: row.house, points: row.points }));
}

async function award(house, amount, context) {
  await Houses.points.adjust(house, amount, contextFor(context));
}

async function count() {
  const rows = await Mysql.query(
    `SELECT m.house_id AS house, COUNT(*) AS members
       FROM hmp_house_memberships m
       JOIN hmp_characters c ON c.id = m.character_id
      WHERE c.status = 'active'
      GROUP BY m.house_id`,
  );
  return rows.map((row) => ({ house: row.house, members: Number(row.members) }));
}

module.exports = { of, set, clear, count, standings, award };
