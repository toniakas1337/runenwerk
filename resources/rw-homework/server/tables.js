// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const Db = Core.service("db");

const ENGINE = "ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci";
const TABLES = [
  `CREATE TABLE IF NOT EXISTS rw_homework_task (
     id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
     school_year INT UNSIGNED NOT NULL,
     week TINYINT UNSIGNED NOT NULL,
     due_week TINYINT UNSIGNED NOT NULL,
     subject VARCHAR(32) NOT NULL,
     class TINYINT UNSIGNED NOT NULL,
     book VARCHAR(40) NOT NULL,
     chapter TINYINT UNSIGNED NOT NULL,
     question VARCHAR(600) NOT NULL DEFAULT '',
     teacher_id BIGINT UNSIGNED NULL,
     teacher_name VARCHAR(80) NOT NULL DEFAULT '',
     set_at BIGINT UNSIGNED NOT NULL,
     due_at BIGINT UNSIGNED NOT NULL,
     status VARCHAR(10) NOT NULL DEFAULT 'open',
     calendar_mark VARCHAR(64) NULL,
     UNIQUE KEY calendar_mark (calendar_mark),
     KEY running (status, due_at),
     KEY lesson (school_year, subject, class)
   ) ${ENGINE}`,
  `CREATE TABLE IF NOT EXISTS rw_homework_work (
     task_id BIGINT UNSIGNED NOT NULL,
     character_id BIGINT UNSIGNED NOT NULL,
     account VARCHAR(64) NOT NULL DEFAULT '',
     status VARCHAR(10) NOT NULL DEFAULT 'open',
     given_at BIGINT UNSIGNED NOT NULL,
     tries TINYINT UNSIGNED NOT NULL DEFAULT 0,
     paused_until BIGINT UNSIGNED NOT NULL DEFAULT 0,
     right_count TINYINT UNSIGNED NOT NULL DEFAULT 0,
     question_count TINYINT UNSIGNED NOT NULL DEFAULT 0,
     essay TEXT NOT NULL,
     handed_at BIGINT UNSIGNED NOT NULL DEFAULT 0,
     grade VARCHAR(4) NULL,
     remark VARCHAR(600) NOT NULL DEFAULT '',
     graded_by VARCHAR(80) NOT NULL DEFAULT '',
     graded_at BIGINT UNSIGNED NOT NULL DEFAULT 0,
     points SMALLINT UNSIGNED NULL,
     paid_at BIGINT UNSIGNED NOT NULL DEFAULT 0,
     is_seen TINYINT UNSIGNED NOT NULL DEFAULT 1,
     PRIMARY KEY (task_id, character_id),
     KEY own (character_id, status)
   ) ${ENGINE}`,
  `CREATE TABLE IF NOT EXISTS rw_homework_detention (
     id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
     character_id BIGINT UNSIGNED NOT NULL,
     task_id BIGINT UNSIGNED NOT NULL,
     reason VARCHAR(400) NOT NULL,
     given_by VARCHAR(80) NOT NULL,
     given_at BIGINT UNSIGNED NOT NULL,
     lifted_by VARCHAR(80) NOT NULL DEFAULT '',
     lifted_at BIGINT UNSIGNED NOT NULL DEFAULT 0,
     KEY own (character_id, lifted_at)
   ) ${ENGINE}`,
  `CREATE TABLE IF NOT EXISTS rw_homework_removed (
     id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
     task_id BIGINT UNSIGNED NOT NULL,
     character_id BIGINT UNSIGNED NOT NULL,
     essay TEXT NOT NULL,
     reason VARCHAR(400) NOT NULL,
     removed_by VARCHAR(80) NOT NULL,
     account VARCHAR(64) NOT NULL,
     removed_at BIGINT UNSIGNED NOT NULL
   ) ${ENGINE}`,
];

async function create() {
  for (const table of TABLES) await Db.query(table);
}

module.exports = { create };
