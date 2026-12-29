// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

class Refusal extends Error {}

function readText(value, shortest, longest) {
  if (typeof value !== "string") return null;
  const text = value.replace(/[\u0000-\u001f\u007f\s]+/g, " ").trim();
  return text.length >= shortest && text.length <= longest ? text : null;
}

function readInteger(value, least, most) {
  return Number.isInteger(value) && value >= least && value <= most ? value : null;
}

function demand(value, notice) {
  if (value === null || value === undefined) throw new Refusal(notice);
  return value;
}

function settle(result) {
  if (result.error) throw new Refusal(result.error);
  return result.text;
}

module.exports = { Refusal, readText, readInteger, demand, settle };
