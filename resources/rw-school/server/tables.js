// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const Db = Core.service("db");

const ENGINE = "ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci";
const TABLES = [
  `CREATE TABLE IF NOT EXISTS rw_school_student (
     character_id BIGINT UNSIGNED NOT NULL PRIMARY KEY,
     character_name VARCHAR(80) NOT NULL,
     year TINYINT UNSIGNED NOT NULL DEFAULT 1,
     graduated TINYINT UNSIGNED NOT NULL DEFAULT 0,
     since_school_year INT NOT NULL DEFAULT 0,
     since_term TINYINT NOT NULL DEFAULT 0,
     created_at DATETIME NOT NULL
   ) ${ENGINE}`,
  `CREATE TABLE IF NOT EXISTS rw_school_learned (
     character_id BIGINT UNSIGNED NOT NULL,
     topic VARCHAR(48) NOT NULL,
     kind VARCHAR(12) NOT NULL,
     subject VARCHAR(32) NOT NULL,
     year TINYINT UNSIGNED NOT NULL,
     via VARCHAR(16) NOT NULL,
     lesson_id INT UNSIGNED NULL,
     learned_at DATETIME NOT NULL,
     PRIMARY KEY (character_id, topic)
   ) ${ENGINE}`,
  `CREATE TABLE IF NOT EXISTS rw_school_teaching (
     character_id BIGINT UNSIGNED NOT NULL,
     subject VARCHAR(32) NOT NULL,
     character_name VARCHAR(80) NOT NULL,
     set_by VARCHAR(80) NOT NULL,
     set_at DATETIME NOT NULL,
     PRIMARY KEY (character_id, subject)
   ) ${ENGINE}`,
  `CREATE TABLE IF NOT EXISTS rw_school_lesson (
     id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
     kind VARCHAR(12) NOT NULL,
     subject VARCHAR(32) NOT NULL,
     year TINYINT UNSIGNED NOT NULL,
     topic VARCHAR(48) NULL,
     title VARCHAR(80) NOT NULL,
     room VARCHAR(60) NOT NULL,
     teacher_id BIGINT UNSIGNED NOT NULL,
     teacher_name VARCHAR(80) NOT NULL,
     starts_at DATETIME NOT NULL,
     duration_min SMALLINT UNSIGNED NOT NULL,
     seats SMALLINT UNSIGNED NOT NULL,
     status VARCHAR(12) NOT NULL DEFAULT 'planned',
     school_year INT NOT NULL,
     term TINYINT NOT NULL,
     started_at DATETIME NULL,
     ended_at DATETIME NULL,
     KEY idx_rw_school_lesson_start (starts_at),
     KEY idx_rw_school_lesson_teacher (teacher_id, status)
   ) ${ENGINE}`,
  `CREATE TABLE IF NOT EXISTS rw_school_enrolment (
     lesson_id INT UNSIGNED NOT NULL,
     character_id BIGINT UNSIGNED NOT NULL,
     character_name VARCHAR(80) NOT NULL,
     enrolled_at DATETIME NOT NULL,
     minutes INT NOT NULL DEFAULT 0,
     present TINYINT NOT NULL DEFAULT 0,
     PRIMARY KEY (lesson_id, character_id),
     KEY idx_rw_school_enrolment_character (character_id)
   ) ${ENGINE}`,
  `CREATE TABLE IF NOT EXISTS rw_school_exam (
     character_id BIGINT UNSIGNED NOT NULL,
     subject VARCHAR(32) NOT NULL,
     school_year INT NOT NULL,
     year TINYINT UNSIGNED NOT NULL,
     grade CHAR(1) NOT NULL,
     mistakes INT NOT NULL,
     via VARCHAR(12) NOT NULL,
     examiner_name VARCHAR(80) NULL,
     attempts INT NOT NULL DEFAULT 0,
     taken_at DATETIME NOT NULL,
     PRIMARY KEY (character_id, subject, school_year)
   ) ${ENGINE}`,
  `CREATE TABLE IF NOT EXISTS rw_school_self_study (
     character_id BIGINT UNSIGNED NOT NULL,
     day DATE NOT NULL,
     attempts INT NOT NULL DEFAULT 0,
     learned TINYINT NOT NULL DEFAULT 0,
     PRIMARY KEY (character_id, day)
   ) ${ENGINE}`,
  `CREATE TABLE IF NOT EXISTS rw_school_report (
     id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
     character_id BIGINT UNSIGNED NOT NULL,
     school_year INT NOT NULL,
     term TINYINT NOT NULL,
     year TINYINT UNSIGNED NOT NULL,
     kind VARCHAR(12) NOT NULL,
     subjects TEXT NOT NULL,
     promoted TINYINT NULL,
     seen TINYINT NOT NULL DEFAULT 0,
     issued_at DATETIME NOT NULL,
     UNIQUE KEY idx_rw_school_report_character (character_id, school_year, term)
   ) ${ENGINE}`,
  `CREATE TABLE IF NOT EXISTS rw_school_closing (
     school_year INT NOT NULL,
     term TINYINT NOT NULL,
     closed_at DATETIME NOT NULL,
     house_cup TEXT NULL,
     PRIMARY KEY (school_year, term)
   ) ${ENGINE}`,
  `CREATE TABLE IF NOT EXISTS rw_school_place (
     name VARCHAR(24) NOT NULL PRIMARY KEY,
     kind VARCHAR(16) NOT NULL,
     area_id VARCHAR(64) NOT NULL,
     x DOUBLE NOT NULL,
     y DOUBLE NOT NULL,
     z DOUBLE NOT NULL,
     yaw DOUBLE NOT NULL DEFAULT 0
   ) ${ENGINE}`,
];

async function create() {
  for (const table of TABLES) await Db.query(table);
}

function placeholders(values) {
  return values.map(() => "?").join(", ");
}

module.exports = { create, placeholders };
