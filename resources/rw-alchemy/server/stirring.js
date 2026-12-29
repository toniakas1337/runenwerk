// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const { brewing } = require("./config.js");

const FIRST_MARK = 70;
const LAST_MARK = 340;
const MARK_GAP = 45;
const CLOCK_SLACK = 0.9;

function drawMarks() {
  const free = Math.max(0, LAST_MARK - FIRST_MARK - MARK_GAP * (brewing.marks - 1));
  const offsets = Array.from({ length: brewing.marks }, () => Math.random() * free).sort((a, b) => a - b);
  return offsets.map((offset, index) => Math.round(FIRST_MARK + offset + index * MARK_GAP));
}

function countHits(marks, presses) {
  const angles = (Array.isArray(presses) ? presses : []).filter(Number.isFinite).slice(0, marks.length);
  return marks.filter((mark) => angles.some((angle) => Math.abs(angle - mark) <= brewing.window)).length;
}

function judge({ marks, startedAt }, presses) {
  if (Date.now() - startedAt < brewing.lapMs * CLOCK_SLACK) return "spoiled";
  const hits = countHits(marks, presses);
  if (hits < brewing.needed) return "spoiled";
  return hits === marks.length ? "perfect" : "good";
}

module.exports = { drawMarks, judge };
