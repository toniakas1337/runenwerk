// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const Db = Core.service("db");

const ENGINE = "ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci";
const TABLES = [
  `CREATE TABLE IF NOT EXISTS rw_travel_place (
     id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
     kind VARCHAR(12) NOT NULL,
     title VARCHAR(32) NOT NULL,
     is_known TINYINT(1) NOT NULL DEFAULT 0,
     area_id VARCHAR(96) NOT NULL,
     x DOUBLE NOT NULL,
     y DOUBLE NOT NULL,
     z DOUBLE NOT NULL,
     yaw DOUBLE NOT NULL
   ) ${ENGINE}`,
  `CREATE TABLE IF NOT EXISTS rw_travel_line (
     id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
     first_id INT UNSIGNED NOT NULL,
     second_id INT UNSIGNED NOT NULL,
     price INT UNSIGNED NOT NULL,
     seconds INT UNSIGNED NOT NULL,
     UNIQUE KEY stops (first_id, second_id)
   ) ${ENGINE}`,
  `CREATE TABLE IF NOT EXISTS rw_travel_known (
     character_id BIGINT UNSIGNED NOT NULL,
     place_id INT UNSIGNED NOT NULL,
     known_at DATETIME NOT NULL,
     PRIMARY KEY (character_id, place_id),
     KEY place (place_id)
   ) ${ENGINE}`,
  `CREATE TABLE IF NOT EXISTS rw_travel_journey (
     id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
     character_id BIGINT UNSIGNED NOT NULL,
     kind VARCHAR(12) NOT NULL,
     from_id INT UNSIGNED NOT NULL,
     to_id INT UNSIGNED NOT NULL,
     from_title VARCHAR(32) NOT NULL,
     to_title VARCHAR(32) NOT NULL,
     price INT UNSIGNED NOT NULL,
     paid_from VARCHAR(8) NOT NULL,
     status VARCHAR(8) NOT NULL,
     started_at DATETIME NOT NULL,
     KEY traveller (character_id, started_at),
     KEY status (status),
     KEY started (started_at)
   ) ${ENGINE}`,
];

async function create() {
  for (const table of TABLES) await Db.query(table);
}

module.exports = { create };
