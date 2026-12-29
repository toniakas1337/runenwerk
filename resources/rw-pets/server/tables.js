// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const Db = Core.service("db");

const ENGINE = "ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci";
const TABLES = [
  `CREATE TABLE IF NOT EXISTS rw_pets_animal (
     id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
     character_id BIGINT UNSIGNED NOT NULL,
     kind VARCHAR(32) NOT NULL,
     look VARCHAR(64) NOT NULL,
     name VARCHAR(24) NOT NULL,
     place VARCHAR(8) NOT NULL,
     is_out TINYINT(1) NOT NULL DEFAULT 1,
     satiety DOUBLE NOT NULL,
     price INT UNSIGNED NOT NULL,
     renamed_at BIGINT UNSIGNED NOT NULL DEFAULT 0,
     acquired_at BIGINT UNSIGNED NOT NULL,
     UNIQUE KEY owner (character_id),
     KEY name (name)
   ) ${ENGINE}`,
  `CREATE TABLE IF NOT EXISTS rw_pets_shop (
     id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
     title VARCHAR(32) NOT NULL,
     area_id VARCHAR(96) NOT NULL,
     x DOUBLE NOT NULL,
     y DOUBLE NOT NULL,
     z DOUBLE NOT NULL,
     yaw DOUBLE NOT NULL
   ) ${ENGINE}`,
];

async function create() {
  for (const table of TABLES) await Db.query(table);
}

module.exports = { create };
