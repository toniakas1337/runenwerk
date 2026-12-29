// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const School = Core.service("school");
const { shares, points } = require("./config.js");

const FALLBACK = ["O", "E", "A", "M", "S", "T"];
const ROUNDING = 1e-9;

function scale() {
  const grades = School.grades();
  return Array.isArray(grades) && grades.length ? grades : FALLBACK;
}

function fromAnswers(right, count) {
  const grades = scale();
  if (!count) return null;
  const place = shares.findIndex((share) => right / count >= share - ROUNDING);
  return grades[Math.min(place < 0 ? shares.length : place, grades.length - 1)];
}

function isKnown(grade) {
  return scale().includes(grade);
}

function pointsFor(grade) {
  return points.byGrade[scale().indexOf(grade)] ?? 0;
}

module.exports = { scale, fromAnswers, isKnown, pointsFor };
