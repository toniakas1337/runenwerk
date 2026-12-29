// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

class Refusal extends Error {}

function readText(value, shortest, longest) {
  if (typeof value !== "string") return null;
  const text = value.replace(/[\u0000-\u001f\u007f\s]+/g, " ").trim();
  return text.length >= shortest && text.length <= longest ? text : null;
}

function readInt(value, smallest, largest) {
  return Number.isInteger(value) && value >= smallest && value <= largest ? value : null;
}

function readChoice(value, allowed) {
  return allowed.includes(value) ? value : null;
}

function demand(value, hint) {
  if (value === null || value === undefined) throw new Refusal(hint);
  return value;
}

function readData(data) {
  if (typeof data !== "string") return data && typeof data === "object" && !Array.isArray(data) ? data : {};
  try {
    return readData(JSON.parse(data));
  } catch {
    return {};
  }
}

async function settle(run) {
  try {
    return { text: await run() };
  } catch (err) {
    if (err instanceof Refusal) return { error: err.message };
    throw err;
  }
}

module.exports = { Refusal, readText, readInt, readChoice, demand, readData, settle };
