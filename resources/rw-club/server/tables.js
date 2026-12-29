// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const Db = Core.service("db");

const ENGINE = "ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci";
const TABLES = [
  `CREATE TABLE IF NOT EXISTS rw_club_season (
     id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
     kind VARCHAR(8) NOT NULL,
     number INT UNSIGNED NOT NULL,
     starts_at DATETIME NULL,
     ends_at DATETIME NOT NULL,
     UNIQUE KEY idx_rw_club_season_number (kind, number)
   ) ${ENGINE}`,
  `CREATE TABLE IF NOT EXISTS rw_club_rating (
     season_id INT UNSIGNED NOT NULL,
     character_id BIGINT UNSIGNED NOT NULL,
     house VARCHAR(32) NULL,
     rating INT NOT NULL,
     duels INT UNSIGNED NOT NULL DEFAULT 0,
     wins INT UNSIGNED NOT NULL DEFAULT 0,
     losses INT UNSIGNED NOT NULL DEFAULT 0,
     draws INT UNSIGNED NOT NULL DEFAULT 0,
     PRIMARY KEY (season_id, character_id),
     KEY idx_rw_club_rating_place (season_id, rating)
   ) ${ENGINE}`,
  `CREATE TABLE IF NOT EXISTS rw_club_duel (
     id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
     season_id INT UNSIGNED NOT NULL,
     low_id BIGINT UNSIGNED NOT NULL,
     high_id BIGINT UNSIGNED NOT NULL,
     winner_id BIGINT UNSIGNED NULL,
     outcome VARCHAR(8) NOT NULL,
     seconds INT UNSIGNED NOT NULL,
     is_counted TINYINT UNSIGNED NOT NULL,
     low_change INT NOT NULL,
     high_change INT NOT NULL,
     fought_at DATETIME NOT NULL,
     KEY idx_rw_club_duel_pair (low_id, high_id, fought_at),
     KEY idx_rw_club_duel_season (season_id)
   ) ${ENGINE}`,
  `CREATE TABLE IF NOT EXISTS rw_club_tournament (
     id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
     title VARCHAR(80) NOT NULL,
     leader_id BIGINT UNSIGNED NOT NULL,
     leader_name VARCHAR(128) NOT NULL,
     status VARCHAR(12) NOT NULL,
     place TEXT NOT NULL,
     winner_id BIGINT UNSIGNED NULL,
     opened_at DATETIME NOT NULL,
     started_at DATETIME NULL,
     ended_at DATETIME NULL
   ) ${ENGINE}`,
  `CREATE TABLE IF NOT EXISTS rw_club_entry (
     tournament_id INT UNSIGNED NOT NULL,
     character_id BIGINT UNSIGNED NOT NULL,
     name VARCHAR(128) NOT NULL,
     house VARCHAR(32) NULL,
     is_out TINYINT UNSIGNED NOT NULL DEFAULT 0,
     signed_at DATETIME NOT NULL,
     PRIMARY KEY (tournament_id, character_id)
   ) ${ENGINE}`,
  `CREATE TABLE IF NOT EXISTS rw_club_bout (
     tournament_id INT UNSIGNED NOT NULL,
     round TINYINT UNSIGNED NOT NULL,
     slot TINYINT UNSIGNED NOT NULL,
     a_id BIGINT UNSIGNED NULL,
     b_id BIGINT UNSIGNED NULL,
     winner_id BIGINT UNSIGNED NULL,
     status VARCHAR(8) NOT NULL,
     result VARCHAR(10) NULL,
     draws TINYINT UNSIGNED NOT NULL DEFAULT 0,
     PRIMARY KEY (tournament_id, round, slot)
   ) ${ENGINE}`,
];

async function create() {
  for (const table of TABLES) await Db.query(table);
}

module.exports = { create };
