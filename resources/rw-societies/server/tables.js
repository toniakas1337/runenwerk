// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const Db = Core.service("db");

const ENGINE = "ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci";
const TABLES = [
  `CREATE TABLE IF NOT EXISTS rw_societies_society (
     id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
     name VARCHAR(40) NOT NULL,
     sign VARCHAR(16) NOT NULL,
     room_key CHAR(24) NOT NULL,
     founder_id BIGINT UNSIGNED NOT NULL,
     fee INT UNSIGNED NOT NULL DEFAULT 0,
     paid_from VARCHAR(8) NOT NULL,
     status VARCHAR(8) NOT NULL,
     lighting VARCHAR(16) NOT NULL,
     password VARCHAR(24) NULL,
     hint VARCHAR(160) NULL,
     area_id VARCHAR(96) NULL,
     x DOUBLE NULL,
     y DOUBLE NULL,
     z DOUBLE NULL,
     yaw DOUBLE NULL,
     moved_at BIGINT UNSIGNED NOT NULL DEFAULT 0,
     founded_at BIGINT UNSIGNED NOT NULL,
     ended_at BIGINT UNSIGNED NOT NULL DEFAULT 0,
     KEY status (status, ended_at)
   ) ${ENGINE}`,
  `CREATE TABLE IF NOT EXISTS rw_societies_member (
     society_id INT UNSIGNED NOT NULL,
     character_id BIGINT UNSIGNED NOT NULL,
     member_rank TINYINT UNSIGNED NOT NULL,
     joined_at BIGINT UNSIGNED NOT NULL,
     seen_at BIGINT UNSIGNED NOT NULL,
     PRIMARY KEY (society_id, character_id),
     KEY member (character_id)
   ) ${ENGINE}`,
  `CREATE TABLE IF NOT EXISTS rw_societies_notice (
     id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
     society_id INT UNSIGNED NOT NULL,
     character_id BIGINT UNSIGNED NOT NULL,
     text VARCHAR(1000) NOT NULL,
     posted_at BIGINT UNSIGNED NOT NULL,
     KEY sheet (society_id, posted_at)
   ) ${ENGINE}`,
  `CREATE TABLE IF NOT EXISTS rw_societies_log (
     id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
     society_id INT UNSIGNED NOT NULL,
     kind VARCHAR(16) NOT NULL,
     actor_id BIGINT UNSIGNED NULL,
     target_id BIGINT UNSIGNED NULL,
     is_staff TINYINT UNSIGNED NOT NULL DEFAULT 0,
     detail VARCHAR(1000) NOT NULL DEFAULT '',
     noted_at BIGINT UNSIGNED NOT NULL,
     KEY society (society_id, id),
     KEY age (noted_at)
   ) ${ENGINE}`,
];

async function create() {
  for (const table of TABLES) await Db.query(table);
}

module.exports = { create };
