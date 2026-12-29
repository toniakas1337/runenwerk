// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const DAY_MS = 86400000;
const DATE_TIME = /^(\d{4})-(\d\d)-(\d\d)[ T](\d\d):(\d\d):(\d\d)/;

function pad(number) {
  return String(number).padStart(2, "0");
}

function toDateTime(ms) {
  const time = new Date(ms);
  const day = `${time.getFullYear()}-${pad(time.getMonth() + 1)}-${pad(time.getDate())}`;
  return `${day} ${pad(time.getHours())}:${pad(time.getMinutes())}:${pad(time.getSeconds())}`;
}

function toMs(value) {
  if (value instanceof Date) return value.getTime();
  const parts = DATE_TIME.exec(String(value ?? ""));
  if (!parts) return 0;
  const [year, month, day, hour, minute, second] = parts.slice(1).map(Number);
  return new Date(year, month - 1, day, hour, minute, second).getTime();
}

function midnight(ms) {
  const time = new Date(ms);
  return new Date(time.getFullYear(), time.getMonth(), time.getDate()).getTime();
}

module.exports = { DAY_MS, toDateTime, toMs, midnight };
