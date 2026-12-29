// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const SECOND_MS = 1000;
const MINUTE_MS = 60000;
const HOUR_MS = 3600000;
const DAY_MS = 86400000;
const DATE_TIME = /^(\d{4})-(\d\d)-(\d\d)(?:[ T](\d\d):(\d\d):(\d\d))?/;

function pad(number) {
  return String(number).padStart(2, "0");
}

function toDay(ms) {
  const time = new Date(ms);
  return `${time.getFullYear()}-${pad(time.getMonth() + 1)}-${pad(time.getDate())}`;
}

function toDateTime(ms) {
  const time = new Date(ms);
  return `${toDay(ms)} ${pad(time.getHours())}:${pad(time.getMinutes())}:${pad(time.getSeconds())}`;
}

function toMs(value) {
  if (value instanceof Date) return value.getTime();
  const parts = DATE_TIME.exec(String(value ?? ""));
  if (!parts) return 0;
  const [year, month, day, hour = 0, minute = 0, second = 0] = parts.slice(1).map((part) => Number(part ?? 0));
  return new Date(year, month - 1, day, hour, minute, second).getTime();
}

function midnight(ms) {
  const time = new Date(ms);
  return new Date(time.getFullYear(), time.getMonth(), time.getDate()).getTime();
}

module.exports = { SECOND_MS, MINUTE_MS, HOUR_MS, DAY_MS, toDay, toDateTime, toMs, midnight };
