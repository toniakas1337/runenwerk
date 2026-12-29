// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const Db = Core.service("db");

const ENGINE = "ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci";
const TABLES = [
  `CREATE TABLE IF NOT EXISTS rw_library_shelf (
     id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
     title VARCHAR(40) NOT NULL,
     kind VARCHAR(10) NOT NULL,
     books TEXT NOT NULL,
     area_id VARCHAR(96) NOT NULL,
     x DOUBLE NOT NULL,
     y DOUBLE NOT NULL,
     z DOUBLE NOT NULL,
     yaw DOUBLE NOT NULL
   ) ${ENGINE}`,
  `CREATE TABLE IF NOT EXISTS rw_library_reading (
     character_id BIGINT UNSIGNED NOT NULL,
     book VARCHAR(40) NOT NULL,
     kind VARCHAR(10) NOT NULL,
     status VARCHAR(8) NOT NULL,
     sittings INT UNSIGNED NOT NULL DEFAULT 0,
     last_at DATETIME NOT NULL,
     done_at DATETIME NULL,
     PRIMARY KEY (character_id, book),
     KEY traces (kind, last_at)
   ) ${ENGINE}`,
  `CREATE TABLE IF NOT EXISTS rw_library_chapter (
     character_id BIGINT UNSIGNED NOT NULL,
     book VARCHAR(40) NOT NULL,
     chapter TINYINT UNSIGNED NOT NULL,
     read_at DATETIME NOT NULL,
     PRIMARY KEY (character_id, book, chapter)
   ) ${ENGINE}`,
  `CREATE TABLE IF NOT EXISTS rw_library_mark (
     character_id BIGINT UNSIGNED NOT NULL,
     book VARCHAR(40) NOT NULL,
     chapter TINYINT UNSIGNED NOT NULL,
     leaf SMALLINT UNSIGNED NOT NULL,
     marked_at DATETIME NOT NULL,
     PRIMARY KEY (character_id, book)
   ) ${ENGINE}`,
];

async function create() {
  for (const table of TABLES) await Db.query(table);
}

module.exports = { create };
