// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Mysql = Imports.get("hmp-mysql");

const DROPPED = /^write (ECONNRESET|EPIPE)$/;

async function query(sql, values) {
  try {
    return await Mysql.query(sql, values);
  } catch (error) {
    if (!DROPPED.test(String(error?.message))) throw error;
    return Mysql.query(sql, values);
  }
}

module.exports = { query };
