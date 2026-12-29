// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const Db = Core.service("db");

const ENGINE = "ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci";
const TABLES = [
  `CREATE TABLE IF NOT EXISTS rw_housing_room (
     id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
     title VARCHAR(40) NOT NULL,
     area_id VARCHAR(96) NOT NULL,
     x DOUBLE NOT NULL,
     y DOUBLE NOT NULL,
     z DOUBLE NOT NULL,
     yaw DOUBLE NOT NULL,
     chest_x DOUBLE NULL,
     chest_y DOUBLE NULL,
     chest_z DOUBLE NULL
   ) ${ENGINE}`,
  `CREATE TABLE IF NOT EXISTS rw_housing_lodging (
     id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
     room_id INT UNSIGNED NOT NULL,
     title VARCHAR(40) NOT NULL,
     kind VARCHAR(8) NOT NULL,
     rent INT UNSIGNED NOT NULL,
     area_id VARCHAR(96) NOT NULL,
     x DOUBLE NOT NULL,
     y DOUBLE NOT NULL,
     z DOUBLE NOT NULL,
     yaw DOUBLE NOT NULL
   ) ${ENGINE}`,
  `CREATE TABLE IF NOT EXISTS rw_housing_tenancy (
     id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
     lodging_id INT UNSIGNED NOT NULL,
     open_lodging_id INT UNSIGNED NULL,
     lodging_title VARCHAR(40) NOT NULL,
     character_id BIGINT UNSIGNED NOT NULL,
     rent INT UNSIGNED NOT NULL,
     weeks INT UNSIGNED NOT NULL DEFAULT 0,
     started_at BIGINT UNSIGNED NOT NULL,
     paid_until BIGINT UNSIGNED NOT NULL,
     arrears_since BIGINT UNSIGNED NULL,
     is_leaving TINYINT(1) NOT NULL DEFAULT 0,
     ended_at BIGINT UNSIGNED NULL,
     end_reason VARCHAR(16) NOT NULL DEFAULT '',
     end_note VARCHAR(120) NOT NULL DEFAULT '',
     is_told TINYINT(1) NOT NULL DEFAULT 0,
     UNIQUE KEY open_lodging (open_lodging_id),
     KEY tenant (character_id, ended_at)
   ) ${ENGINE}`,
  `CREATE TABLE IF NOT EXISTS rw_housing_key (
     tenancy_id INT UNSIGNED NOT NULL,
     character_id BIGINT UNSIGNED NOT NULL,
     can_chest TINYINT(1) NOT NULL DEFAULT 0,
     given_at BIGINT UNSIGNED NOT NULL,
     PRIMARY KEY (tenancy_id, character_id)
   ) ${ENGINE}`,
  `CREATE TABLE IF NOT EXISTS rw_housing_rent (
     id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
     tenancy_id INT UNSIGNED NOT NULL,
     week INT UNSIGNED NOT NULL,
     amount INT UNSIGNED NOT NULL,
     paid_from VARCHAR(8) NOT NULL,
     status VARCHAR(8) NOT NULL,
     created_at BIGINT UNSIGNED NOT NULL,
     UNIQUE KEY week (tenancy_id, week),
     KEY status (status)
   ) ${ENGINE}`,
  `CREATE TABLE IF NOT EXISTS rw_housing_item (
     id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
     tenancy_id INT UNSIGNED NULL,
     character_id BIGINT UNSIGNED NOT NULL,
     item VARCHAR(128) NOT NULL,
     amount INT UNSIGNED NOT NULL,
     UNIQUE KEY chest (tenancy_id, item),
     KEY owner (character_id, tenancy_id)
   ) ${ENGINE}`,
  `CREATE TABLE IF NOT EXISTS rw_housing_inside (
     character_id BIGINT UNSIGNED NOT NULL PRIMARY KEY,
     lodging_id INT UNSIGNED NOT NULL,
     door TEXT NOT NULL,
     room TEXT NOT NULL,
     last_spot TEXT NULL
   ) ${ENGINE}`,
  `CREATE TABLE IF NOT EXISTS rw_housing_log (
     id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
     lodging_id INT UNSIGNED NOT NULL,
     character_id BIGINT UNSIGNED NOT NULL,
     what VARCHAR(16) NOT NULL,
     detail VARCHAR(191) NOT NULL,
     created_at BIGINT UNSIGNED NOT NULL,
     KEY lodging (lodging_id, id),
     KEY age (created_at)
   ) ${ENGINE}`,
];

async function create() {
  for (const table of TABLES) await Db.query(table);
  await Db.query("ALTER TABLE rw_housing_tenancy ADD COLUMN IF NOT EXISTS refund_due INT UNSIGNED NOT NULL DEFAULT 0");
}

module.exports = { create };
