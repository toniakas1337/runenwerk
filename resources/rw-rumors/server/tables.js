// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const Db = Core.service("db");

const ENGINE = "ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci";
const TABLES = [
  `CREATE TABLE IF NOT EXISTS rw_rumors_text (
     id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
     kind VARCHAR(8) NOT NULL,
     title VARCHAR(60) NOT NULL DEFAULT '',
     body TEXT NOT NULL,
     hand VARCHAR(8) NOT NULL,
     is_signed TINYINT(1) NOT NULL DEFAULT 0,
     author_id BIGINT UNSIGNED NOT NULL,
     author_account BIGINT UNSIGNED NOT NULL,
     author_name VARCHAR(120) NOT NULL,
     state VARCHAR(8) NOT NULL,
     is_hidden TINYINT(1) NOT NULL DEFAULT 0,
     holder_id BIGINT UNSIGNED NULL,
     is_unread TINYINT(1) NOT NULL DEFAULT 0,
     is_under_door TINYINT(1) NOT NULL DEFAULT 0,
     board_id INT UNSIGNED NULL,
     area_id VARCHAR(96) NOT NULL,
     x DOUBLE NOT NULL,
     y DOUBLE NOT NULL,
     z DOUBLE NOT NULL,
     created_at BIGINT NOT NULL,
     moved_at BIGINT NOT NULL,
     ends_at BIGINT NOT NULL,
     KEY by_state (state, ends_at),
     KEY by_holder (holder_id, state),
     KEY by_board (board_id, state),
     KEY by_author (author_account, state)
   ) ${ENGINE}`,
  `CREATE TABLE IF NOT EXISTS rw_rumors_echo (
     id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
     text_id BIGINT UNSIGNED NOT NULL,
     loss DOUBLE NOT NULL,
     area_id VARCHAR(96) NOT NULL,
     x DOUBLE NOT NULL,
     y DOUBLE NOT NULL,
     z DOUBLE NOT NULL,
     ends_at BIGINT NOT NULL,
     KEY by_text (text_id),
     KEY by_end (ends_at)
   ) ${ENGINE}`,
  `CREATE TABLE IF NOT EXISTS rw_rumors_heard (
     text_id BIGINT UNSIGNED NOT NULL,
     character_id BIGINT UNSIGNED NOT NULL,
     loss DOUBLE NOT NULL,
     heard_at BIGINT NOT NULL,
     is_forgotten TINYINT(1) NOT NULL DEFAULT 0,
     PRIMARY KEY (text_id, character_id),
     KEY by_character (character_id, heard_at)
   ) ${ENGINE}`,
  `CREATE TABLE IF NOT EXISTS rw_rumors_board (
     id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
     title VARCHAR(40) NOT NULL,
     has_model TINYINT(1) NOT NULL DEFAULT 0,
     area_id VARCHAR(96) NOT NULL,
     x DOUBLE NOT NULL,
     y DOUBLE NOT NULL,
     z DOUBLE NOT NULL,
     yaw DOUBLE NOT NULL
   ) ${ENGINE}`,
  `CREATE TABLE IF NOT EXISTS rw_rumors_report (
     id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
     text_id BIGINT UNSIGNED NOT NULL,
     reporter_id BIGINT UNSIGNED NOT NULL,
     reporter_account BIGINT UNSIGNED NOT NULL,
     reason VARCHAR(255) NOT NULL,
     reported_at BIGINT NOT NULL,
     status VARCHAR(10) NOT NULL DEFAULT 'open',
     UNIQUE KEY once (text_id, reporter_account),
     KEY by_status (status, reported_at)
   ) ${ENGINE}`,
  `CREATE TABLE IF NOT EXISTS rw_rumors_log (
     id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
     text_id BIGINT UNSIGNED NULL,
     action VARCHAR(12) NOT NULL,
     character_id BIGINT UNSIGNED NOT NULL,
     account_id BIGINT UNSIGNED NOT NULL,
     other_id BIGINT UNSIGNED NULL,
     detail VARCHAR(255) NOT NULL DEFAULT '',
     happened_at BIGINT NOT NULL,
     KEY by_text (text_id, id),
     KEY by_character (character_id, action, happened_at),
     KEY by_time (happened_at)
   ) ${ENGINE}`,
  `CREATE TABLE IF NOT EXISTS rw_rumors_suspension (
     account_id BIGINT UNSIGNED NOT NULL PRIMARY KEY,
     character_id BIGINT UNSIGNED NOT NULL,
     reason VARCHAR(255) NOT NULL,
     until_at BIGINT NOT NULL,
     set_by BIGINT UNSIGNED NOT NULL
   ) ${ENGINE}`,
  `CREATE TABLE IF NOT EXISTS rw_rumors_message (
     id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
     account_id BIGINT UNSIGNED NOT NULL,
     text VARCHAR(1000) NOT NULL,
     kind VARCHAR(10) NOT NULL,
     made_at BIGINT NOT NULL,
     KEY by_account (account_id)
   ) ${ENGINE}`,
  "CREATE INDEX IF NOT EXISTS by_account ON rw_rumors_log (account_id, action, happened_at)",
];

async function create() {
  for (const table of TABLES) await Db.query(table);
}

module.exports = { create };
