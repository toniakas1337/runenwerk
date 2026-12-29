// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const Db = Core.service("db");

const ENGINE = "ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci";
const TABLES = [
  `CREATE TABLE IF NOT EXISTS rw_alchemy_place (
     name VARCHAR(32) NOT NULL PRIMARY KEY,
     kind VARCHAR(24) NOT NULL,
     area_id VARCHAR(96) NOT NULL,
     x DOUBLE NOT NULL,
     y DOUBLE NOT NULL,
     z DOUBLE NOT NULL,
     yaw DOUBLE NOT NULL
   ) ${ENGINE}`,
  `CREATE TABLE IF NOT EXISTS rw_alchemy_day (
     character_id BIGINT UNSIGNED NOT NULL,
     day DATE NOT NULL,
     gathered INT UNSIGNED NOT NULL DEFAULT 0,
     sold INT UNSIGNED NOT NULL DEFAULT 0,
     PRIMARY KEY (character_id, day)
   ) ${ENGINE}`,
  `CREATE TABLE IF NOT EXISTS rw_alchemy_brew (
     character_id BIGINT UNSIGNED NOT NULL PRIMARY KEY,
     cauldron VARCHAR(32) NOT NULL,
     recipe VARCHAR(24) NOT NULL,
     amount INT UNSIGNED NOT NULL,
     quality VARCHAR(12) NOT NULL,
     ready_at BIGINT UNSIGNED NOT NULL
   ) ${ENGINE}`,
  `CREATE TABLE IF NOT EXISTS rw_alchemy_shelf (
     id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
     place VARCHAR(32) NOT NULL,
     owner_id BIGINT UNSIGNED NOT NULL,
     recipe VARCHAR(24) NOT NULL,
     price INT UNSIGNED NOT NULL,
     amount INT UNSIGNED NOT NULL,
     UNIQUE KEY goods (place, owner_id, recipe)
   ) ${ENGINE}`,
  `CREATE TABLE IF NOT EXISTS rw_alchemy_sale (
     id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
     seller_id BIGINT UNSIGNED NOT NULL,
     buyer_id BIGINT UNSIGNED NOT NULL,
     item VARCHAR(64) NOT NULL,
     amount INT UNSIGNED NOT NULL,
     price INT UNSIGNED NOT NULL,
     via VARCHAR(8) NOT NULL,
     paid TINYINT UNSIGNED NOT NULL,
     sold_at DATETIME NOT NULL,
     KEY unpaid (paid),
     KEY seller (seller_id, sold_at)
   ) ${ENGINE}`,
];

async function create() {
  for (const table of TABLES) await Db.query(table);
}

module.exports = { create };
