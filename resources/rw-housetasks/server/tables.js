// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const Db = Core.service("db");

const ENGINE = "ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci";
const TABLES = [
  `CREATE TABLE IF NOT EXISTS rw_housetasks_week (
     id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
     status VARCHAR(8) NOT NULL,
     task_id VARCHAR(48) NOT NULL,
     task TEXT NOT NULL,
     starts_at BIGINT NOT NULL,
     ends_at BIGINT NOT NULL,
     closed_at BIGINT NOT NULL DEFAULT 0,
     redrawn_by BIGINT UNSIGNED NULL,
     redrawn_name VARCHAR(128) NULL,
     redrawn_reason VARCHAR(255) NULL,
     KEY idx_rw_housetasks_week_status (status, ends_at)
   ) ${ENGINE}`,
  `CREATE TABLE IF NOT EXISTS rw_housetasks_house (
     week_id INT UNSIGNED NOT NULL,
     house VARCHAR(32) NOT NULL,
     heads INT UNSIGNED NOT NULL,
     goal INT UNSIGNED NOT NULL,
     done INT UNSIGNED NOT NULL DEFAULT 0,
     reached_at BIGINT NOT NULL DEFAULT 0,
     is_best TINYINT UNSIGNED NOT NULL DEFAULT 0,
     points INT UNSIGNED NOT NULL DEFAULT 0,
     paid_at BIGINT NOT NULL DEFAULT 0,
     PRIMARY KEY (week_id, house)
   ) ${ENGINE}`,
  `CREATE TABLE IF NOT EXISTS rw_housetasks_deed (
     id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
     week_id INT UNSIGNED NOT NULL,
     character_id BIGINT UNSIGNED NOT NULL,
     house VARCHAR(32) NOT NULL,
     day CHAR(10) NOT NULL,
     amount INT UNSIGNED NOT NULL,
     mark VARCHAR(96) NULL,
     done_at BIGINT NOT NULL,
     UNIQUE KEY idx_rw_housetasks_deed_mark (week_id, character_id, mark),
     KEY idx_rw_housetasks_deed_house (week_id, house)
   ) ${ENGINE}`,
  `CREATE TABLE IF NOT EXISTS rw_housetasks_member (
     character_id BIGINT UNSIGNED NOT NULL PRIMARY KEY,
     house VARCHAR(32) NULL,
     is_exempt TINYINT UNSIGNED NOT NULL DEFAULT 0,
     seen_at BIGINT NOT NULL DEFAULT 0,
     told_week INT UNSIGNED NOT NULL DEFAULT 0,
     KEY idx_rw_housetasks_member_seen (seen_at)
   ) ${ENGINE}`,
  `CREATE TABLE IF NOT EXISTS rw_housetasks_heard (
     deed VARCHAR(24) NOT NULL PRIMARY KEY,
     heard_at BIGINT NOT NULL
   ) ${ENGINE}`,
];

async function create() {
  for (const table of TABLES) await Db.query(table);
}

module.exports = { create };
