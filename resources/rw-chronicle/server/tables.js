// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const Db = Core.service("db");

const ENGINE = "ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci";
const TABLES = [
  `CREATE TABLE IF NOT EXISTS rw_chronicle_entry (
     id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
     character_id BIGINT UNSIGNED NOT NULL,
     module VARCHAR(48) NOT NULL,
     kind VARCHAR(24) NOT NULL,
     text_key VARCHAR(96) NOT NULL,
     data TEXT NOT NULL,
     happened_at DATETIME NOT NULL,
     school_year INT NULL,
     year TINYINT UNSIGNED NULL,
     visibility VARCHAR(8) NOT NULL DEFAULT 'public',
     is_routine TINYINT UNSIGNED NOT NULL DEFAULT 0,
     mark VARCHAR(128) NULL,
     UNIQUE KEY idx_rw_chronicle_entry_mark (character_id, mark),
     KEY idx_rw_chronicle_entry_time (character_id, happened_at),
     KEY idx_rw_chronicle_entry_routine (is_routine, happened_at)
   ) ${ENGINE}`,
  `CREATE TABLE IF NOT EXISTS rw_chronicle_tally (
     character_id BIGINT UNSIGNED NOT NULL,
     name VARCHAR(32) NOT NULL,
     amount INT UNSIGNED NOT NULL DEFAULT 0,
     PRIMARY KEY (character_id, name)
   ) ${ENGINE}`,
];

async function create() {
  for (const table of TABLES) await Db.query(table);
}

module.exports = { create };
