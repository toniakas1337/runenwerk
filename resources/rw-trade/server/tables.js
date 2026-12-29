// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const Db = Core.service("db");

const ENGINE = "ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci";
const TABLES = [
  `CREATE TABLE IF NOT EXISTS rw_trade_counter (
     id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
     title VARCHAR(32) NOT NULL,
     character_id BIGINT UNSIGNED NULL,
     job VARCHAR(64) NULL,
     last_keeper_id BIGINT UNSIGNED NULL,
     area_id VARCHAR(96) NOT NULL,
     x DOUBLE NOT NULL,
     y DOUBLE NOT NULL,
     z DOUBLE NOT NULL,
     yaw DOUBLE NOT NULL
   ) ${ENGINE}`,
  `CREATE TABLE IF NOT EXISTS rw_trade_goods (
     id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
     counter_id INT UNSIGNED NULL,
     character_id BIGINT UNSIGNED NOT NULL,
     item VARCHAR(96) NOT NULL,
     price INT UNSIGNED NOT NULL DEFAULT 0,
     amount INT UNSIGNED NOT NULL,
     UNIQUE KEY goods (counter_id, item),
     KEY waiting (character_id, counter_id)
   ) ${ENGINE}`,
  `CREATE TABLE IF NOT EXISTS rw_trade_sale (
     id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
     counter_id INT UNSIGNED NOT NULL,
     seller_id BIGINT UNSIGNED NOT NULL,
     buyer_id BIGINT UNSIGNED NOT NULL,
     item VARCHAR(96) NOT NULL,
     amount INT UNSIGNED NOT NULL,
     price INT UNSIGNED NOT NULL,
     fee INT UNSIGNED NOT NULL DEFAULT 0,
     paid_from VARCHAR(8) NOT NULL,
     status VARCHAR(8) NOT NULL,
     payout_id INT UNSIGNED NOT NULL DEFAULT 0,
     sold_at DATETIME NOT NULL,
     KEY till (counter_id, payout_id, status),
     KEY buyer (buyer_id, sold_at),
     KEY seller (seller_id, sold_at)
   ) ${ENGINE}`,
  `CREATE TABLE IF NOT EXISTS rw_trade_payout (
     id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
     counter_id INT UNSIGNED NOT NULL,
     character_id BIGINT UNSIGNED NOT NULL,
     amount INT UNSIGNED NOT NULL DEFAULT 0,
     status VARCHAR(8) NOT NULL,
     taken_at DATETIME NOT NULL,
     KEY status (status)
   ) ${ENGINE}`,
  `CREATE TABLE IF NOT EXISTS rw_trade_deal (
     id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
     first_id BIGINT UNSIGNED NOT NULL,
     second_id BIGINT UNSIGNED NOT NULL,
     status VARCHAR(8) NOT NULL,
     made_at DATETIME NOT NULL,
     KEY status (status),
     KEY first (first_id, made_at),
     KEY second (second_id, made_at)
   ) ${ENGINE}`,
  `CREATE TABLE IF NOT EXISTS rw_trade_line (
     id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
     deal_id INT UNSIGNED NOT NULL,
     giver_id BIGINT UNSIGNED NOT NULL,
     taker_id BIGINT UNSIGNED NOT NULL,
     item VARCHAR(96) NOT NULL,
     amount INT UNSIGNED NOT NULL,
     KEY deal (deal_id),
     KEY item (item)
   ) ${ENGINE}`,
];

async function create() {
  for (const table of TABLES) await Db.query(table);
}

module.exports = { create };
