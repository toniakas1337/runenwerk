// Copyright (c) 2026 Dennis Andres, tunichtgut-rp.de

const Core = Imports.get("rw-core").core;
const { exam, homework: rules } = require("./config.js");
const { logError } = require("./base.js");

const Service = Core.service("homework", ["results"]);
const WAIT_MS = 3000000;
const startedAt = Date.now();

function isAwaited() {
  return rules.weight > 0 && !Core.has("homework") && Date.now() - startedAt < WAIT_MS;
}

async function read(schoolYear, characterId) {
  if (!rules.weight || !Core.has("homework")) return new Map();
  const results = await Service.results(schoolYear, characterId);
  return new Map(results.map((entry) => [`${entry.characterId}:${entry.subject}:${entry.year}`, entry]));
}

function readIfPossible(schoolYear, characterId) {
  return read(schoolYear, characterId).catch((err) => {
    logError(err);
    return new Map();
  });
}

function average({ grades, missed }) {
  const worst = exam.grades.length - 1;
  const places = [...grades.map((grade) => exam.grades.indexOf(grade)).filter((place) => place >= 0), ...Array(missed).fill(worst)];
  return places.length >= rules.least ? places.reduce((sum, place) => sum + place, 0) / places.length : null;
}

function weigh(grade, results) {
  const place = exam.grades.indexOf(grade);
  const mean = place < 0 || !results ? null : average(results);
  if (mean === null) return grade;
  const change = Math.max(-rules.maxSteps, Math.min(rules.maxSteps, Math.ceil((mean - place) * rules.weight - 0.5)));
  return exam.grades[Math.max(0, Math.min(exam.grades.length - 1, place + change))];
}

module.exports = { isAwaited, read, readIfPossible, weigh };
