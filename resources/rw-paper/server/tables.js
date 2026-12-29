// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const Db = Core.service("db");

const ENGINE = "ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci";
const TABLES = [
  `CREATE TABLE IF NOT EXISTS rw_paper_article (
     id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
     character_id BIGINT UNSIGNED NOT NULL,
     account_id BIGINT UNSIGNED NOT NULL,
     status VARCHAR(12) NOT NULL DEFAULT 'draft',
     section VARCHAR(32) NOT NULL,
     headline VARCHAR(160) NOT NULL DEFAULT '',
     body MEDIUMTEXT NOT NULL,
     pen_name VARCHAR(64) NOT NULL DEFAULT '',
     remark VARCHAR(1000) NOT NULL DEFAULT '',
     is_corrected TINYINT(1) NOT NULL DEFAULT 0,
     is_unseen TINYINT(1) NOT NULL DEFAULT 0,
     revision INT UNSIGNED NOT NULL DEFAULT 1,
     issue_id INT UNSIGNED NULL,
     position SMALLINT UNSIGNED NULL,
     created_at BIGINT UNSIGNED NOT NULL,
     changed_at BIGINT UNSIGNED NOT NULL,
     submitted_at BIGINT UNSIGNED NOT NULL DEFAULT 0,
     KEY by_author (character_id, status),
     KEY by_status (status, submitted_at),
     KEY by_issue (issue_id, position)
   ) ${ENGINE}`,
  `CREATE TABLE IF NOT EXISTS rw_paper_version (
     id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
     article_id INT UNSIGNED NOT NULL,
     kind VARCHAR(12) NOT NULL,
     character_id BIGINT UNSIGNED NOT NULL,
     account_id BIGINT UNSIGNED NOT NULL,
     section VARCHAR(32) NOT NULL,
     headline VARCHAR(160) NOT NULL,
     body MEDIUMTEXT NOT NULL,
     pen_name VARCHAR(64) NOT NULL DEFAULT '',
     made_at BIGINT UNSIGNED NOT NULL,
     KEY by_article (article_id, id),
     KEY by_account (account_id, kind, made_at)
   ) ${ENGINE}`,
  `CREATE TABLE IF NOT EXISTS rw_paper_issue (
     id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
     status VARCHAR(12) NOT NULL DEFAULT 'planned',
     number INT UNSIGNED NULL,
     name VARCHAR(64) NOT NULL DEFAULT '',
     motto VARCHAR(160) NOT NULL DEFAULT '',
     dateline VARCHAR(64) NOT NULL DEFAULT '',
     published_at BIGINT UNSIGNED NULL,
     changed_at BIGINT UNSIGNED NOT NULL,
     is_settled TINYINT(1) NOT NULL DEFAULT 0,
     UNIQUE KEY by_number (number),
     KEY by_status (status, number),
     KEY by_change (changed_at)
   ) ${ENGINE}`,
  `CREATE TABLE IF NOT EXISTS rw_paper_print (
     issue_id INT UNSIGNED NOT NULL,
     position SMALLINT UNSIGNED NOT NULL,
     article_id INT UNSIGNED NOT NULL,
     status VARCHAR(12) NOT NULL DEFAULT 'printed',
     section VARCHAR(32) NOT NULL,
     section_name VARCHAR(64) NOT NULL,
     headline VARCHAR(160) NOT NULL,
     body MEDIUMTEXT NOT NULL,
     byline VARCHAR(160) NOT NULL,
     PRIMARY KEY (issue_id, position),
     KEY by_article (article_id)
   ) ${ENGINE}`,
  `CREATE TABLE IF NOT EXISTS rw_paper_member (
     character_id BIGINT UNSIGNED NOT NULL PRIMARY KEY,
     role VARCHAR(8) NOT NULL,
     since_at BIGINT UNSIGNED NOT NULL,
     seen_at BIGINT UNSIGNED NOT NULL
   ) ${ENGINE}`,
  `CREATE TABLE IF NOT EXISTS rw_paper_reader (
     character_id BIGINT UNSIGNED NOT NULL PRIMARY KEY,
     told_number INT UNSIGNED NOT NULL DEFAULT 0,
     read_number INT UNSIGNED NOT NULL DEFAULT 0
   ) ${ENGINE}`,
  `CREATE TABLE IF NOT EXISTS rw_paper_log (
     id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
     made_at BIGINT UNSIGNED NOT NULL,
     action VARCHAR(24) NOT NULL,
     article_id INT UNSIGNED NULL,
     issue_id INT UNSIGNED NULL,
     target_id BIGINT UNSIGNED NULL,
     character_id BIGINT UNSIGNED NOT NULL,
     account_id BIGINT UNSIGNED NOT NULL,
     reason VARCHAR(1000) NOT NULL DEFAULT '',
     KEY by_article (article_id),
     KEY by_time (made_at)
   ) ${ENGINE}`,
  `CREATE TABLE IF NOT EXISTS rw_paper_report (
     id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
     article_id INT UNSIGNED NOT NULL,
     issue_id INT UNSIGNED NOT NULL,
     reporter_id BIGINT UNSIGNED NOT NULL,
     reporter_account BIGINT UNSIGNED NOT NULL,
     reason VARCHAR(1000) NOT NULL,
     reported_at BIGINT UNSIGNED NOT NULL,
     status VARCHAR(10) NOT NULL DEFAULT 'open',
     UNIQUE KEY once (article_id, reporter_account),
     KEY by_reporter (reporter_account, reported_at),
     KEY by_status (status, reported_at)
   ) ${ENGINE}`,
  `CREATE TABLE IF NOT EXISTS rw_paper_stand (
     id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
     title VARCHAR(40) NOT NULL,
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
